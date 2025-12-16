import { Request, Response } from "express";
import { env } from "../config/env";
import { AuthRequest } from "../middleware/authMiddleware";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../prisma";

// LinkedIn OAuth Config
const CLIENT_ID = env.LINKEDIN_CLIENT_ID;
const CLIENT_SECRET = env.LINKEDIN_CLIENT_SECRET;
const REDIRECT_URI = `http://localhost:${env.PORT}/api/auth/linkedin/login`;
const SCOPE = "openid profile email";

export const getLinkedinAuthUrl = (req: Request, res: Response) => {
  const state = Math.random().toString(36).substring(7);
  const authUrl = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${CLIENT_ID}&redirect_uri=${encodeURIComponent(
    REDIRECT_URI
  )}&state=${state}&scope=${encodeURIComponent(SCOPE)}`;
  res.json({ url: authUrl });
};

export const linkLinkedinCallback = async (req: AuthRequest, res: Response) => {
  const { code } = req.body;
  const userId = req.user.id;

  if (!code) {
    res.status(400).json({ error: "Authorization code missing" });
    return;
  }

  try {
    const tokenResponse = await fetch(
      "https://www.linkedin.com/oauth/v2/accessToken",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code: code as string,
          redirect_uri: REDIRECT_URI,
          client_id: CLIENT_ID!,
          client_secret: CLIENT_SECRET!,
        }),
      }
    );

    const tokenData = (await tokenResponse.json()) as any;

    if (tokenData.error) {
      res
        .status(400)
        .json({ error: tokenData.error_description || "LinkedIn Token Error" });
      return;
    }

    const { access_token, expires_in, refresh_token } = tokenData;

    const profileResponse = await fetch(
      "https://api.linkedin.com/v2/userinfo",
      {
        headers: { Authorization: `Bearer ${access_token}` },
      }
    );

    const profileData = (await profileResponse.json()) as any;
    const linkedinUrn = profileData.sub;

    const expiresAt = new Date(Date.now() + expires_in * 1000);

    const account = await prisma.linkedinAccount.upsert({
      where: { userId },
      update: {
        accessToken: access_token,
        refreshToken: refresh_token,
        tokenExpiresAt: expiresAt,
        providerUserId: linkedinUrn,
      },
      create: {
        userId,
        accessToken: access_token,
        refreshToken: refresh_token,
        tokenExpiresAt: expiresAt,
        providerUserId: linkedinUrn,
      },
    });

    res.json({ success: true, account });
  } catch (error) {
    console.error("LinkedIn Link Error:", error);
    res.status(500).json({ error: "Failed to link LinkedIn account" });
  }
};

export const loginWithLinkedinCallback = async (
  req: Request,
  res: Response
) => {
  const code = req.query.code as string;

  if (!code) {
    return res.status(400).json({ error: "Authorization code missing" });
  }

  try {
    // 1️⃣ Exchange code for access token
    const tokenResponse = await fetch(
      "https://www.linkedin.com/oauth/v2/accessToken",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: REDIRECT_URI,
          client_id: CLIENT_ID!,
          client_secret: CLIENT_SECRET!,
        }),
      }
    );

    const tokenData = (await tokenResponse.json()) as any;

    if (tokenData.error) {
      return res
        .status(400)
        .json({ error: tokenData.error_description || "LinkedIn Token Error" });
    }

    const { access_token, expires_in, refresh_token } = tokenData;
    const expiresAt = new Date(Date.now() + expires_in * 1000);

    const userInfoResponse = await fetch(
  "https://api.linkedin.com/v2/userinfo",
  {
    headers: {
      Authorization: `Bearer ${access_token}`,
    },
  }
);

    const userInfo = (await userInfoResponse.json()) as any;

    if (userInfo.error) {
    return res.status(400).json({
        error: "Failed to fetch LinkedIn user info",
        details: userInfo,
    });
    }

    const linkedinUserId = userInfo.sub;        // REQUIRED
    const email = userInfo.email;               // REQUIRED
    const name = userInfo.name || null;
    const profilePicture = userInfo.picture || null;

    if (!linkedinUserId || !email) {
    return res.status(400).json({
        error: "Invalid LinkedIn user info response",
        userInfo,
    });
    }

    // 3️⃣ Upsert user + LinkedIn account transactionally
    const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.upsert({
        where: { email },
        update: {
        name,
        image: profilePicture,
        },
        create: {
        email,
        name,
        image: profilePicture,
        },
    });

    await tx.linkedinAccount.upsert({
        where: { userId: user.id },
        update: {
        providerUserId: linkedinUserId,
        accessToken: access_token,
        refreshToken: refresh_token,
        tokenExpiresAt: expiresAt,
        },
        create: {
        userId: user.id,
        providerUserId: linkedinUserId,
        accessToken: access_token,
        refreshToken: refresh_token,
        tokenExpiresAt: expiresAt,
        },
    });

    return { id: user.id, email: user.email };
    });

        const token = jwt.sign(
            { id: result.id, email: result.email },
            env.JWT_SECRET,
            { expiresIn: '7d' }
        );

    // 5️⃣ Set cookie
    res.cookie("token", token, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    // 6️⃣ Redirect to frontend
    res.redirect("http://localhost:3000/dashboard");
  } catch (error) {
    console.error("LinkedIn Login Error:", error);
    res.status(500).json({ error: "Failed to login with LinkedIn" });
  }
};

// export const register = async (req: Request, res: Response) => {
//     const { email, password } = req.body;

//     if (!email || !password) {
//         res.status(400).json({ error: 'Email and password are required' });
//         return;
//     }

//     try {
//         const existingUser = await prisma.user.findUnique({ where: { email } });
//         if (existingUser) {
//             res.status(400).json({ error: 'User already exists' });
//             return;
//         }

//         const hashedPassword = await bcrypt.hash(password, 10);

//         const user = await prisma.user.create({
//             data: {
//                 email,
//                 // password: hashedPassword,
//             },
//         });

//         res.status(201).json({ message: 'User created successfully', userId: user.id });
//     } catch (error) {
//         console.error('Register Error:', error);
//         res.status(500).json({ error: 'Registration failed' });
//     }
// };

// export const login = async (req: Request, res: Response) => {
//     const { email, password } = req.body;

//     if (!email || !password) {
//         res.status(400).json({ error: 'Email and password are required' });
//         return;
//     }

//     try {
//         const user = await prisma.user.findUnique({ where: { email } });

//         if (!user) {
//             res.status(401).json({ error: 'Invalid credentials' });
//             return;
//         }

//         const isMatch = await bcrypt.compare(password, user.password);

//         if (!isMatch) {
//             res.status(401).json({ error: 'Invalid credentials' });
//             return;
//         }

//         const token = jwt.sign(
//             { id: user.id, email: user.email },
//             env.JWT_SECRET,
//             { expiresIn: '7d' }
//         );

//         res.json({ token, user: { id: user.id, email: user.email } });
//     } catch (error) {
//         console.error('Login Error:', error);
//         res.status(500).json({ error: 'Login failed' });
//     }
// };

// Get current authenticated user
export const getCurrentUser = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.id;
  console.log("🚀 ~ getCurrentUser ~ userId:", userId)
  if (!userId) {
    res.status(400).json({ error: "User ID missing in token" });
    return;
  }
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, image: true, name: true },
    });
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.json(user);
  } catch (error) {
    console.error("Get Current User Error:", error);
    res.status(500).json({ error: "Failed to retrieve user" });
  }
};

export const logout = async (req: AuthRequest, res: Response) => {
  res.json({ message: "Logout successful" });
};
