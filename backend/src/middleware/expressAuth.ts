import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET && process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable is required in production');
}

const SECRET = JWT_SECRET || 'maa-pos-dev-only-secret';

export interface AuthenticatedRequest extends Request {
    user?: {
        sub: string;
        outletId: string;
        role: 'waiter' | 'captain' | 'manager' | 'admin';
        name?: string;
    };
}

export function signToken(payload: { sub: string; outletId: string | null; role: string; name: string }): string {
    return jwt.sign(payload, SECRET, { expiresIn: '24h' });
}

export const authenticate = (roles: string[] = []) => {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Missing or invalid token' });
        }

        const token = authHeader.split(' ')[1];

        try {
            const payload = jwt.verify(token, SECRET) as AuthenticatedRequest['user'];

            // Role Check
            if (roles.length > 0 && !roles.includes(payload!.role)) {
                return res.status(403).json({ error: 'Insufficient permissions' });
            }

            req.user = payload;
            next();
        } catch (error) {
            console.error('Auth Verification Failed:', error);
            return res.status(401).json({ error: 'Invalid token' });
        }
    };
};
