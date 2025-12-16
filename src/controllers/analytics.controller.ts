import { Request, Response } from "express";
import { AuthRequest } from "../middleware/authMiddleware";
import { prisma } from "../prisma";
import fetch from "node-fetch";

const LINKEDIN_TOKEN = process.env.LINKEDIN_ACCESS_TOKEN!;

interface LinkedInAnalytics {
  numLikes: number;
  numComments: number;
  numShares: number;
}

// Helper to fetch LinkedIn analytics
const fetchLinkedInAnalytics = async (postUrn: string): Promise<LinkedInAnalytics> => {
  try {
    const res = await fetch(
      `https://api.linkedin.com/v2/socialActions/${encodeURIComponent(postUrn)}`,
      {
        headers: {
          Authorization: `Bearer ${LINKEDIN_TOKEN}`,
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

export const getDashboardAnalytics = async (req: AuthRequest, res: Response) => {
  const userId = req.user.id;

  try {
    const posts = await prisma.post.findMany({
      where: { userId },
      include: { analytics: true },
    });

    // Fetch LinkedIn analytics for each post
    const postsWithAnalytics = await Promise.all(
      posts.map(async (post) => {
        const linkedinAnalytics = post.linkedinPostUrn
          ? await fetchLinkedInAnalytics(post.linkedinPostUrn)
          : { numLikes: 0, numComments: 0, numShares: 0 };

        // Update analytics in DB
        await prisma.postAnalytics.upsert({
          where: { postId: post.id },
          update: {
            numLikes: linkedinAnalytics.numLikes,
            numComments: linkedinAnalytics.numComments,
            numShares: linkedinAnalytics.numShares,
          },
          create: {
            postId: post.id,
            numLikes: linkedinAnalytics.numLikes,
            numComments: linkedinAnalytics.numComments,
            numShares: linkedinAnalytics.numShares,
          },
        });

        return {
          ...post,
          analytics: linkedinAnalytics,
        };
      })
    );

    // Aggregation
    const totalPosts = postsWithAnalytics.length;
    const totalLikes = postsWithAnalytics.reduce(
      (sum, p) => sum + (p.analytics?.numLikes || 0),
      0
    );
    const totalComments = postsWithAnalytics.reduce(
      (sum, p) => sum + (p.analytics?.numComments || 0),
      0
    );
    const totalShares = postsWithAnalytics.reduce(
      (sum, p) => sum + (p.analytics?.numShares || 0),
      0
    );

    // Recent posts
    const recentPosts = postsWithAnalytics
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 5);

    res.json({
      overview: {
        totalPosts,
        totalLikes,
        totalComments,
        totalShares,
      },
      recentPosts,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch analytics" });
  }
};
