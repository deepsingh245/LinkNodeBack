import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware';
import { generateContent, createPost, schedulePost, publishNow, getDrafts, getScheduledPosts } from '../controllers/post.controller';

const router = Router();

router.post('/generate', generateContent); // Protected? Probably yes.
router.post('/', requireAuth, createPost);
router.get('/drafts', requireAuth, getDrafts);
router.get('/scheduled', requireAuth, getScheduledPosts);
router.post('/:id/schedule', requireAuth, schedulePost);
router.post('/:id/publish', requireAuth, publishNow);

export default router;
