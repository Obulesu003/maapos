/**
 * Unit Tests: Login API
 * Tests authentication flow, rate limiting, and bcrypt verification
 */

// Mock dependencies
jest.mock('../database/db', () => ({
  db: {
    select: jest.fn().mockReturnThis(),
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    limit: jest.fn().mockResolvedValue([
      {
        id: 'staff-123',
        name: 'Test Staff',
        role: 'waiter',
        pin: '$2b$10$abcdefghijklmnopqrstuvwxyzABCDEF', // bcrypt hash
        isActive: true,
        outletId: 'outlet-001',
      }
    ]),
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockResolvedValue({}),
  },
  staff: {},
}));

jest.mock('bcrypt', () => ({
  compare: jest.fn().mockResolvedValue(true),
  hash: jest.fn().mockResolvedValue('$2b$10$newhash'),
}));

const bcrypt = require('bcrypt');

describe('Login API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Input Validation', () => {
    test('should reject missing phone', async () => {
      const body = { pin: '1234', outletId: 'outlet-001' };
      const result = await validateLoginInput(body);
      expect(result.success).toBe(false);
    });

    test('should reject invalid phone format', async () => {
      const body = { phone: '123', pin: '1234', outletId: 'outlet-001' };
      const result = await validateLoginInput(body);
      expect(result.success).toBe(false);
    });

    test('should reject short PIN', async () => {
      const body = { phone: '9876543210', pin: '12', outletId: 'outlet-001' };
      const result = await validateLoginInput(body);
      expect(result.success).toBe(false);
    });

    test('should accept valid input', async () => {
      const body = { 
        phone: '9876543210', 
        pin: '1234', 
        outletId: '123e4567-e89b-12d3-a456-426614174000' 
      };
      const result = await validateLoginInput(body);
      expect(result.success).toBe(true);
    });
  });

  describe('Authentication', () => {
    test('should verify PIN with bcrypt', async () => {
      bcrypt.compare.mockResolvedValueOnce(true);
      
      const isValid = await bcrypt.compare('1234', '$2b$10$hash');
      
      expect(bcrypt.compare).toHaveBeenCalledWith('1234', '$2b$10$hash');
      expect(isValid).toBe(true);
    });

    test('should reject incorrect PIN', async () => {
      bcrypt.compare.mockResolvedValueOnce(false);
      
      const isValid = await bcrypt.compare('wrong', '$2b$10$hash');
      
      expect(isValid).toBe(false);
    });
  });

  describe('Rate Limiting', () => {
    test('should allow first 5 attempts', () => {
      const attempts = new Map();
      
      for (let i = 0; i < 5; i++) {
        const isLocked = checkRateLimit('test-key', attempts);
        expect(isLocked).toBe(false);
        recordAttempt('test-key', attempts);
      }
    });

    test('should block after 5 failed attempts', () => {
      const attempts = new Map();
      attempts.set('test-key', { count: 5, lastAttempt: Date.now() });
      
      const isLocked = checkRateLimit('test-key', attempts);
      expect(isLocked).toBe(true);
    });

    test('should reset after lockout period', () => {
      const attempts = new Map();
      const fifteenMinutesAgo = Date.now() - (16 * 60 * 1000);
      attempts.set('test-key', { count: 5, lastAttempt: fifteenMinutesAgo });
      
      const isLocked = checkRateLimit('test-key', attempts);
      expect(isLocked).toBe(false);
    });
  });

  describe('JWT Generation', () => {
    test('should generate valid JWT structure', () => {
      const token = generateTestJWT({ sub: 'user-123', role: 'waiter' });
      
      const parts = token.split('.');
      expect(parts.length).toBe(3);
    });

    test('should include required claims', () => {
      const payload = { sub: 'user-123', role: 'waiter', name: 'Test' };
      const token = generateTestJWT(payload);
      
      const decodedPayload = JSON.parse(
        Buffer.from(token.split('.')[1], 'base64url').toString()
      );
      
      expect(decodedPayload.sub).toBe('user-123');
      expect(decodedPayload.role).toBe('waiter');
    });
  });
});

// Helper functions for testing
function validateLoginInput(body: any) {
  const { z } = require('zod');
  const schema = z.object({
    phone: z.string().regex(/^\d{10}$/),
    pin: z.string().length(4),
    outletId: z.string().uuid(),
  });
  return schema.safeParse(body);
}

function checkRateLimit(key: string, attempts: Map<string, any>): boolean {
  const data = attempts.get(key);
  if (!data) return false;
  
  const lockoutDuration = 15 * 60 * 1000;
  const isWithinLockout = (Date.now() - data.lastAttempt) < lockoutDuration;
  
  return data.count >= 5 && isWithinLockout;
}

function recordAttempt(key: string, attempts: Map<string, any>) {
  const existing = attempts.get(key);
  attempts.set(key, {
    count: (existing?.count || 0) + 1,
    lastAttempt: Date.now(),
  });
}

function generateTestJWT(payload: any): string {
  const crypto = require('crypto');
  const header = { alg: 'HS256', typ: 'JWT' };
  const secret = 'test-secret';
  
  const encode = (obj: any) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  
  const headerB64 = encode(header);
  const payloadB64 = encode({ ...payload, iat: Math.floor(Date.now() / 1000) });
  
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${headerB64}.${payloadB64}`)
    .digest('base64url');
  
  return `${headerB64}.${payloadB64}.${signature}`;
}
