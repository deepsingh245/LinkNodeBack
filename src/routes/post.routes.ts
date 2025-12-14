import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware';
import { generateContent, createPost, schedulePost, publishNow } from '../controllers/post.controller';

const router = Router();

router.post('/generate', generateContent); // Protected? Probably yes.
router.post('/', requireAuth, createPost);
router.post('/:id/schedule', requireAuth, schedulePost);
router.post('/:id/publish', requireAuth, publishNow);

export default router;
