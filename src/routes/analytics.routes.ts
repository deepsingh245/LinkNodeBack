import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware';
import { getDashboardAnalytics } from '../controllers/analytics.controller';

const router = Router();

router.get('/dashboard', requireAuth, getDashboardAnalytics);

export default router;
