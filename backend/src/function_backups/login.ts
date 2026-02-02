/**
 * API: Staff Login
 * PIN-based authentication → JWT token
 * SECURITY: bcrypt for PIN hashing, rate limiting ready
 */

import { app } from '@azure/functions';
import { db, staff } from '../database/db';
import { StaffLoginSchema } from '../middleware/validation';
import { eq, and } from 'drizzle-orm';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';

// JWT secret - in production, use Azure Key Vault
const JWT_SECRET = process.env.JWT_SECRET || 'maa-pos-secret-key-change-in-prod';
const TOKEN_EXPIRY = 8 * 60 * 60; // 8 hours (one shift)
const SALT_ROUNDS = 10;

// In-memory rate limiting (use Redis in production)
const loginAttempts = new Map<string, { count: number; lastAttempt: number }>();
const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minutes

app.http('login', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: async (request, context) => {
    try {
      // 1. Validate request
      const body = await request.json();
      const validation = StaffLoginSchema.safeParse(body);
      
      if (!validation.success) {
        return {
          status: 400,
          jsonBody: { error: 'Invalid request', details: validation.error.flatten() },
        };
      }
      
      const { phone, pin, outletId } = validation.data;
      
      // 2. Rate limiting check
      const rateLimitKey = `${phone}:${outletId}`;
      const attempts = loginAttempts.get(rateLimitKey);
      
      if (attempts) {
        const timeSinceLastAttempt = Date.now() - attempts.lastAttempt;
        
        if (attempts.count >= MAX_ATTEMPTS && timeSinceLastAttempt < LOCKOUT_DURATION) {
          const remainingLockout = Math.ceil((LOCKOUT_DURATION - timeSinceLastAttempt) / 60000);
          return {
            status: 429,
            jsonBody: { 
              error: 'Too many login attempts', 
              retryAfterMinutes: remainingLockout 
            },
          };
        }
        
        // Reset if lockout period passed
        if (timeSinceLastAttempt >= LOCKOUT_DURATION) {
          loginAttempts.delete(rateLimitKey);
        }
      }
      
      // 3. Find staff member
      const [staffMember] = await db
        .select({
          id: staff.id,
          name: staff.name,
          role: staff.role,
          pin: staff.pin, // This should be a bcrypt hash in DB
          isActive: staff.isActive,
          outletId: staff.outletId,
        })
        .from(staff)
        .where(and(
          eq(staff.phone, phone),
          eq(staff.outletId, outletId)
        ))
        .limit(1);
      
      if (!staffMember) {
        recordFailedAttempt(rateLimitKey);
        return {
          status: 401,
          jsonBody: { error: 'Invalid credentials' },
        };
      }
      
      // 4. Verify PIN with bcrypt
      // For backward compatibility: check if PIN is already hashed
      let isValidPin = false;
      if (staffMember.pin.startsWith('$2')) {
        // Bcrypt hash
        isValidPin = await bcrypt.compare(pin, staffMember.pin);
      } else {
        // Legacy plaintext (migrate on success)
        isValidPin = staffMember.pin === pin;
        if (isValidPin) {
          // Migrate to bcrypt hash
          const hashedPin = await bcrypt.hash(pin, SALT_ROUNDS);
          await db.update(staff).set({ pin: hashedPin }).where(eq(staff.id, staffMember.id));
          context.log(`[AUTH] Migrated PIN to bcrypt for staff ${staffMember.id}`);
        }
      }
      
      if (!isValidPin) {
        recordFailedAttempt(rateLimitKey);
        // Log masked phone for security
        context.log(`[AUTH] Failed login attempt for ${phone.slice(0,3)}****${phone.slice(-2)}`);
        return {
          status: 401,
          jsonBody: { error: 'Invalid credentials' },
        };
      }
      
      // 5. Check if active
      if (!staffMember.isActive) {
        return {
          status: 403,
          jsonBody: { error: 'Account is deactivated. Contact manager.' },
        };
      }
      
      // 6. Clear rate limit on success
      loginAttempts.delete(rateLimitKey);
      
      // 7. Generate JWT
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
      
      // 8. Log successful login (masked phone)
      context.log(`[AUTH] Successful login: ${staffMember.name} (${staffMember.role})`);
      
      return {
        status: 200,
        jsonBody: {
          success: true,
          token,
          user: {
            id: staffMember.id,
            name: staffMember.name,
            role: staffMember.role,
          },
          expiresIn: TOKEN_EXPIRY,
        },
      };
      
    } catch (error) {
      context.error('[login] Error:', error);
      return {
        status: 500,
        jsonBody: { error: 'Login failed' },
      };
    }
  },
});

function recordFailedAttempt(key: string) {
  const existing = loginAttempts.get(key);
  loginAttempts.set(key, {
    count: (existing?.count || 0) + 1,
    lastAttempt: Date.now(),
  });
}

/**
 * JWT generation using HMAC-SHA256
 */
function generateJWT(payload: object): string {
  const header = { alg: 'HS256', typ: 'JWT' };
  
  const encodeBase64 = (obj: object) => 
    Buffer.from(JSON.stringify(obj)).toString('base64url');
  
  const headerB64 = encodeBase64(header);
  const payloadB64 = encodeBase64(payload);
  
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${headerB64}.${payloadB64}`)
    .digest('base64url');
  
  return `${headerB64}.${payloadB64}.${signature}`;
}

/**
 * Utility: Hash a new PIN (for staff creation/update)
 */
export async function hashPin(pin: string): Promise<string> {
  return bcrypt.hash(pin, SALT_ROUNDS);
}
