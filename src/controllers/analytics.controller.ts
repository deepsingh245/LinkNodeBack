import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthRequest } from '../middleware/authMiddleware';

const prisma = new PrismaClient();

export const getDashboardAnalytics = async (req: AuthRequest, res: Response) => {
    const userId = req.user.id;

    try {
        const posts = await prisma.post.findMany({
            where: { userId },
            include: { analytics: true },
        });

        // Simple aggregation
        const totalPosts = posts.length;
        const totalLikes = posts.reduce((sum, p) => sum + (p.analytics?.likes || 0), 0);
        const totalViews = posts.reduce((sum, p) => sum + (p.analytics?.views || 0), 0);
        const totalShares = posts.reduce((sum, p) => sum + (p.analytics?.shares || 0), 0);

        // Recent posts
        const recentPosts = posts
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
            .slice(0, 5);

        res.json({
            overview: {
                totalPosts,
                totalLikes,
                totalViews,
                totalShares
            },
            recentPosts
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch analytics' });
    }
};
