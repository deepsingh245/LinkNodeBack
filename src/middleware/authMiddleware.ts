import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface AuthRequest extends Request {
    user?: any;
}

export const requireAuth = (req: AuthRequest, res: Response, next: NextFunction): void => {
    const token = req.cookies.token;
    console.log("🚀 ~ requireAuth ~ token:", token)

    if (!token) {
        res.status(401).json({ error: 'Missing authentication token' });
        return;
    }

    try {
        const decoded = jwt.verify(token, env.JWT_SECRET);
        console.log("🚀 ~ requireAuth ~ decoded:", decoded)
        req.user = decoded;
        next();
    } catch (err) {
        console.error('Auth error:', err);
        res.status(401).json({ error: 'Invalid or expired token' });
    }
};
