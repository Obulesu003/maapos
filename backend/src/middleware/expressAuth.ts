import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

// Use same secret as before
const JWT_SECRET = process.env.JWT_SECRET || 'maa-pos-secret-key-change-in-prod';

export interface AuthenticatedRequest extends Request {
    user?: {
        sub: string;
        outletId: string;
        role: 'waiter' | 'captain' | 'manager' | 'admin';
        name?: string;
    };
}

export const authenticate = (roles: string[] = []) => {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Missing or invalid token' });
        }

        const token = authHeader.split(' ')[1];

        try {
            // Verify Signature (Manual HMAC-SHA256 as originally implemented)
            const [headerB64, payloadB64, signature] = token.split('.');
            if (!headerB64 || !payloadB64 || !signature) throw new Error('Invalid structure');

            const expectedSignature = crypto
                .createHmac('sha256', JWT_SECRET)
                .update(`${headerB64}.${payloadB64}`)
                .digest('base64url');

            if (signature !== expectedSignature) throw new Error('Invalid signature');

            // Decode Payload
            const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString());
            const now = Math.floor(Date.now() / 1000);

            if (payload.exp < now) throw new Error('Token expired');

            // Role Check
            if (roles.length > 0 && !roles.includes(payload.role)) {
                return res.status(403).json({ error: 'Insufficient permissions' });
            }

            // Attach user to request
            req.user = payload;
            next();
        } catch (error) {
            console.error('Auth Verification Failed:', error);
            return res.status(401).json({ error: 'Invalid token' });
        }
    };
};
