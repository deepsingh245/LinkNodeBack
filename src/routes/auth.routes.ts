import { Router } from 'express';
import { getLinkedinAuthUrl, linkLinkedinCallback, register, login, loginWithLinkedinCallback, getCurrentUser, logout } from '../controllers/auth.controller';
import { requireAuth } from '../middleware/authMiddleware';

const router = Router();

// Auth
router.post('/register', register);
router.post('/login', login);
router.get('/current-user', requireAuth, getCurrentUser)
router.post('/logout', requireAuth, logout)

// GET /api/auth/linkedin/url - Public? Or Protected? Public is fine to get the URL.
router.get('/linkedin/url', getLinkedinAuthUrl);

// POST /api/auth/linkedin/connect - Protected (Link existing account)
router.post('/linkedin/connect', requireAuth, linkLinkedinCallback);

// GET /api/auth/linkedin/login - Public (Sign in with LinkedIn)
router.get('/linkedin/login', loginWithLinkedinCallback);

export default router;
