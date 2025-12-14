import { Queue, Worker } from 'bullmq';
import { env } from '../config/env';
import { PrismaClient } from '@prisma/client';

// Redis connection
const connection = {
    url: env.REDIS_URL,
};

// Queue Definition
export const postQueue = new Queue('post-publishing-queue', { connection });

const prisma = new PrismaClient();

// Worker Definition
const worker = new Worker('post-publishing-queue', async (job) => {
    const { postId, linkedinAccountId } = job.data;
    console.log(`Processing post ${postId} for account ${linkedinAccountId}`);

    try {
        // Fetch Post and Account
        const post = await prisma.post.findUnique({ where: { id: postId } });
        const account = await prisma.linkedinAccount.findUnique({ where: { id: linkedinAccountId } });

        if (!post || !account) {
            throw new Error('Post or Account not found');
        }

        if (post.status !== 'SCHEDULED') {
            console.log('Post status is not SCHEDULED. Skipping.');
            return;
        }

        // LinkedIn API Payload
        const payload = {
            author: `urn:li:person:${account.linkedinUrn}`,
            lifecycleState: 'PUBLISHED',
            specificContent: {
                'com.linkedin.ugc.ShareContent': {
                    shareCommentary: {
                        text: post.content,
                    },
                    shareMediaCategory: 'NONE',
                },
            },
            visibility: {
                'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
            },
        };

        // Make API Call
        const response = await fetch('https://api.linkedin.com/v2/ugcPosts', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${account.accessToken}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
        });

        const data = await response.json() as any;

        if (!response.ok) {
            console.error('LinkedIn Publish Error:', data);
            await prisma.post.update({
                where: { id: postId },
                data: { status: 'FAILED' },
            });
            throw new Error(data.message || 'LinkedIn Publish Failed');
        }

        // Update Post Status
        await prisma.post.update({
            where: { id: postId },
            data: {
                status: 'PUBLISHED',
                publishedAt: new Date(),
                linkedinPostId: data.id,
            },
        });

        console.log(`Post ${postId} published successfully.`);

    } catch (err) {
        console.error('Job failed:', err);
        throw err;
    }
}, { connection });

worker.on('completed', (job) => {
    console.log(`Job ${job.id} completed.`);
});

worker.on('failed', (job, err) => {
    console.log(`Job ${job?.id} failed with ${err.message}`);
});
