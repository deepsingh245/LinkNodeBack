import { Request, Response } from "express";
import { AuthRequest } from "../middleware/authMiddleware";
import { prisma } from "../prisma";
import fetch from "node-fetch";

interface LinkedInAnalytics {
  numLikes: number;
  numComments: number;
  numShares: number;
}

// Helper to fetch LinkedIn analytics
const fetchLinkedInAnalytics = async (postUrn: string,  accessToken: string): Promise<LinkedInAnalytics> => {
  try {
    const res = await fetch(
      `https://api.linkedin.com/v2/socialActions/${encodeURIComponent(postUrn)}`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "X-Restli-Protocol-Version": "2.0.0",
        },
      }
    );
    if (!res.ok) throw new Error("Failed to fetch analytics");
    const data = await res.json() as LinkedInAnalytics;
    return data;
  } catch (err) {
    console.error("LinkedIn Analytics Error:", err);
    return { numLikes: 0, numComments: 0, numShares: 0 };
  }
};

export const getDashboardAnalytics = async (
  req: AuthRequest,
  res: Response
) => {
  const userId = req.user.id;

  try {
    // 1️⃣ Fetch only YOUR data
    const posts = await prisma.post.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });

    // 2️⃣ Fetch LinkedIn analytics in realtime
    const postsWithAnalytics = await Promise.all(
      posts.map(async (post) => {
        if (!post.linkedinPostUrn) {
          return {
            ...post,
            analytics: {
              numLikes: 0,
              numComments: 0,
              numShares: 0,
            },
          };
        }

        const analytics = await fetchLinkedInAnalytics(
          post.linkedinPostUrn,
          req.user.linkedinAccessToken // or fetched from DB
        );

        return {
          ...post,
          analytics,
        };
      })
    );

    // 3️⃣ Aggregations (runtime only)
    const overview = postsWithAnalytics.reduce(
      (acc, post) => {
        acc.totalPosts += 1;
        acc.totalLikes += post.analytics.numLikes;
        acc.totalComments += post.analytics.numComments;
        acc.totalShares += post.analytics.numShares;
        return acc;
      },
      {
        totalPosts: 0,
        totalLikes: 0,
        totalComments: 0,
        totalShares: 0,
      }
    );

    // 4️⃣ Recent posts (last 5)
    const recentPosts = postsWithAnalytics.slice(0, 5);

    res.json({
      overview,
      recentPosts,
    });
  } catch (error) {
    console.error("Dashboard analytics error:", error);
    res.status(500).json({ error: "Failed to fetch dashboard analytics" });
  }
};

