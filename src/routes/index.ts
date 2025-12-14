import { Router } from 'express';
import authRoutes from './auth.routes';
import postRoutes from './post.routes';
import analyticsRoutes from './analytics.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/posts', postRoutes);
router.use('/analytics', analyticsRoutes);

export default router;
