import { Router } from 'express';
import { getLinkedinAuthUrl, linkLinkedinCallback } from '../controllers/auth.controller';
import { requireAuth } from '../middleware/authMiddleware';

const router = Router();

// GET /api/auth/linkedin/url - Public? Or Protected? Public is fine to get the URL.
router.get('/linkedin/url', getLinkedinAuthUrl);

// POST /api/auth/linkedin/connect - Protected
router.post('/linkedin/connect', requireAuth, linkLinkedinCallback);

export default router;
