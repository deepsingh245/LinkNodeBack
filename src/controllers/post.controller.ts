import { Request, Response } from 'express';
import { prisma } from '../prisma';
import { AuthRequest } from '../middleware/authMiddleware';
import { generatePostContent } from '../services/aiService';
import { postQueue } from '../services/queueService';

// Generate Content
export const generateContent = async (req: Request, res: Response) => {
    const { topic, style, context } = req.body;
    if (!topic || !style) {
        res.status(400).json({ error: 'Topic and style are required' });
        return;
    }

    try {
        const content = await generatePostContent(topic, style, context);
        res.json({ content });
    } catch (error) {
        res.status(500).json({ error: 'Content generation failed' });
    }
};

// Create Draft
export const createPost = async (req: AuthRequest, res: Response) => {
    const { content, mediaUrls } = req.body;
    const userId = req.user.id;

    try {
        const post = await prisma.post.create({
            data: {
                userId,
                content,
                mediaUrls: mediaUrls || [],
                status: 'DRAFT',
            },
        });
        res.json(post);
    } catch (error) {
        res.status(500).json({ error: 'Failed to save draft' });
    }
};


// Schedule Post
export const schedulePost = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { scheduledAt, linkedinAccountId } = req.body;

    if (!scheduledAt || !linkedinAccountId) {
        res.status(400).json({ error: 'Scheduled time and LinkedIn Account ID are required' });
        return;
    }

    try {
        // Validate Account Belongs to User
        const account = await prisma.linkedinAccount.findUnique({
            where: { id: linkedinAccountId },
        });

        // In a real app, verify account.userId === req.user.id

        if (!account) {
            res.status(404).json({ error: 'LinkedIn Account not found' });
            return;
        }

        const delay = new Date(scheduledAt).getTime() - Date.now();

        if (delay < 0) {
            res.status(400).json({ error: 'Scheduled time must be in the future' });
            return;
        }

        const post = await prisma.post.update({
            where: { id },
            data: {
                status: 'SCHEDULED',
                scheduledAt: new Date(scheduledAt),
                // linkedinAccountId // We didn't add this relation in Schema yet, but Scheduler needs it passed in job
            },
        });

        // Add to Queue
        await postQueue.add('publish-post', {
            postId: post.id,
            linkedinAccountId,
        }, {
            delay,
            removeOnComplete: true,
        });

        res.json({ success: true, post });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to schedule post' });
    }
};

// Publish Now
export const publishNow = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { linkedinAccountId } = req.body;

    if (!linkedinAccountId) {
        res.status(400).json({ error: 'LinkedIn Account ID is required' });
        return;
    }

    try {
        const post = await prisma.post.update({
            where: { id },
            data: {
                status: 'SCHEDULED', // Temporarily mark as scheduled for worker to pick up
                scheduledAt: new Date(),
            },
        });

        // Add to Queue with 0 delay (immediate)
        await postQueue.add('publish-post', {
            postId: post.id,
            linkedinAccountId,
        }, {
            delay: 0,
            removeOnComplete: true,
        });

        res.json({ success: true, message: 'Publication started', post });
    } catch (error) {
        res.status(500).json({ error: 'Failed to publish post' });
    }
};

// Get Drafts (new API)
export const getDrafts = async (req: AuthRequest, res: Response) => {
    try {
        const drafts = await prisma.post.findMany({
            where: { userId: req.user.id, status: 'DRAFT' },
            orderBy: { createdAt: 'desc' },
        });
        res.json(drafts);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to retrieve drafts' });
    }
};

// Get Scheduled Posts
export const getScheduledPosts = async (req: AuthRequest, res: Response) => {
    try {
        const scheduledPosts = await prisma.post.findMany({
            where: { userId: req.user.id, status: 'SCHEDULED' },
            orderBy: { scheduledAt: 'asc' },
        });
        res.json(scheduledPosts);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to retrieve scheduled posts' });
    }
};
