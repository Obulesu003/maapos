import { Router, Request, Response } from 'express';
import { db, staff } from '../database/db';
import { eq, and } from 'drizzle-orm';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { StaffLoginSchema } from '../middleware/validation';

const router = Router();

// JWT Config
const JWT_SECRET = process.env.JWT_SECRET || 'maa-pos-secret-key-change-in-prod';
const TOKEN_EXPIRY = 24 * 60 * 60; // 24 hours
const SALT_ROUNDS = 10;

// Rate Limiting (In-Memory)
const loginAttempts = new Map<string, { count: number; lastAttempt: number }>();
const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000;

function generateJWT(payload: any) {
    const header = { alg: 'HS256', typ: 'JWT' };
    const encodeBase64 = (obj: any) => Buffer.from(JSON.stringify(obj)).toString('base64url');
    const headerB64 = encodeBase64(header);
    const payloadB64 = encodeBase64(payload);
    const signature = crypto
        .createHmac('sha256', JWT_SECRET)
        .update(`${headerB64}.${payloadB64}`)
        .digest('base64url');
    return `${headerB64}.${payloadB64}.${signature}`;
}

router.post('/login', async (req: Request, res: Response) => {
    try {
        // 1. Validate request
        const validation = StaffLoginSchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({ error: 'Invalid request', details: validation.error.flatten() });
        }

        const { phone, pin, outletId } = validation.data;
        const rateLimitKey = `${phone}:${outletId}`;

        // 2. Rate limiting check
        const attempts = loginAttempts.get(rateLimitKey);
        if (attempts) {
            const timeSinceLastAttempt = Date.now() - attempts.lastAttempt;
            if (attempts.count >= MAX_ATTEMPTS && timeSinceLastAttempt < LOCKOUT_DURATION) {
                return res.status(429).json({
                    error: 'Too many login attempts',
                    retryAfterMinutes: Math.ceil((LOCKOUT_DURATION - timeSinceLastAttempt) / 60000)
                });
            }
            if (timeSinceLastAttempt >= LOCKOUT_DURATION) loginAttempts.delete(rateLimitKey);
        }

        // 3. Find staff
        const [staffMember] = await db
            .select()
            .from(staff)
            .where(and(eq(staff.phone, phone), eq(staff.outletId, outletId)))
            .limit(1);

        if (!staffMember) {
            recordFailedAttempt(rateLimitKey);
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        // 4. Verify PIN
        let isValidPin = false;
        if (staffMember.pin.startsWith('$2')) {
            isValidPin = await bcrypt.compare(pin, staffMember.pin);
        } else {
            isValidPin = staffMember.pin === pin;
            if (isValidPin) {
                // Migrate to bcrypt
                const hashedPin = await bcrypt.hash(pin, SALT_ROUNDS);
                await db.update(staff).set({ pin: hashedPin }).where(eq(staff.id, staffMember.id));
            }
        }

        if (!isValidPin) {
            recordFailedAttempt(rateLimitKey);
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        if (!staffMember.isActive) {
            return res.status(403).json({ error: 'Account is deactivated' });
        }

        // Success
        loginAttempts.delete(rateLimitKey);

        const now = Math.floor(Date.now() / 1000);
        const payload = {
            sub: staffMember.id,
            outletId: staffMember.outletId,
            role: staffMember.role,
            name: staffMember.name,
            iat: now,
            exp: now + TOKEN_EXPIRY,
        };

        const token = generateJWT(payload);

        res.json({
            success: true,
            token,
            user: {
                id: staffMember.id,
                name: staffMember.name,
                role: staffMember.role,
                outletId: staffMember.outletId // ADDED
            },
            expiresIn: TOKEN_EXPIRY
        });

    } catch (error) {
        console.error('[Login] Error:', error);
        res.status(500).json({ error: 'Login failed' });
    }
});

function recordFailedAttempt(key: string) {
    const existing = loginAttempts.get(key);
    loginAttempts.set(key, {
        count: (existing?.count || 0) + 1,
        lastAttempt: Date.now(),
    });
}

export default router;
