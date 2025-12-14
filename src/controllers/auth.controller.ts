import { Request, Response } from 'express';
import { env } from '../config/env';
import { PrismaClient } from '@prisma/client';
import { AuthRequest } from '../middleware/authMiddleware';

const prisma = new PrismaClient();

// LinkedIn OAuth Config
const CLIENT_ID = env.LINKEDIN_CLIENT_ID;
const CLIENT_SECRET = env.LINKEDIN_CLIENT_SECRET;
const REDIRECT_URI = `http://localhost:${env.PORT}/api/auth/linkedin/callback`;
const SCOPE = 'openid profile w_member_social email';

export const getLinkedinAuthUrl = (req: Request, res: Response) => {
    const state = Math.random().toString(36).substring(7);
    const authUrl = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${CLIENT_ID}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&state=${state}&scope=${encodeURIComponent(SCOPE)}`;

    res.json({ url: authUrl });
};

export const linkLinkedinCallback = async (req: AuthRequest, res: Response) => {
    const { code } = req.body;
    const userId = req.user.id;

    if (!code) {
        res.status(400).json({ error: 'Authorization code missing' });
        return;
    }

    try {
        const tokenResponse = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                grant_type: 'authorization_code',
                code: code as string,
                redirect_uri: REDIRECT_URI,
                client_id: CLIENT_ID!,
                client_secret: CLIENT_SECRET!,
            }),
        });

        const tokenData = await tokenResponse.json() as any;

        if (tokenData.error) {
            res.status(400).json({ error: tokenData.error_description || 'LinkedIn Token Error' });
            return;
        }

        const { access_token, expires_in, refresh_token } = tokenData;

        const profileResponse = await fetch('https://api.linkedin.com/v2/userinfo', {
            headers: { Authorization: `Bearer ${access_token}` },
        });

        const profileData = await profileResponse.json() as any;
        const linkedinUrn = profileData.sub;

        const expiresAt = new Date(Date.now() + expires_in * 1000);

        const account = await prisma.linkedinAccount.upsert({
            where: { userId },
            update: {
                accessToken: access_token,
                refreshToken: refresh_token,
                tokenExpiresAt: expiresAt,
                linkedinUrn: linkedinUrn,
            },
            create: {
                userId,
                accessToken: access_token,
                refreshToken: refresh_token,
                tokenExpiresAt: expiresAt,
                linkedinUrn: linkedinUrn,
            },
        });

        res.json({ success: true, account });

    } catch (error) {
        console.error('LinkedIn Link Error:', error);
        res.status(500).json({ error: 'Failed to link LinkedIn account' });
    }
};
