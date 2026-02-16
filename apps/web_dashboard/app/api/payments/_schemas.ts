/**
 * Zod validation schemas for payment API routes.
 * Centralizes input validation and sanitization.
 */

import { z } from 'zod';

// ── Helpers ──────────────────────────────────────────────────────────

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Strip HTML-dangerous characters from a string. */
export function sanitizeString(input: string): string {
  return input.replace(/[<>&"']/g, '');
}

// ── Shared field schemas ─────────────────────────────────────────────

const amountSchema = z
  .number()
  .positive('Amount must be positive')
  .max(1_000_000, 'Amount cannot exceed 1,000,000');

const uuidSchema = z.string().regex(UUID_REGEX, 'Invalid UUID format');

const optionalUuid = z
  .string()
  .regex(UUID_REGEX, 'Invalid UUID format')
  .optional()
  .nullable();

const safeString = (maxLen: number) =>
  z.string().max(maxLen).transform(sanitizeString);

// ── Route Schemas ────────────────────────────────────────────────────

export const createOrderSchema = z.object({
  amount: amountSchema,
  orderId: optionalUuid,
  metadata: z.record(z.unknown()).optional(),
  idempotencyKey: z.string().max(64).optional(),
});

export const refundSchema = z.object({
  transactionId: uuidSchema,
  amount: amountSchema.optional(),
  reason: safeString(500).optional(),
});

export const recordOfflineSchema = z.object({
  orderId: optionalUuid,
  amount: amountSchema,
  method: z.enum(['cash', 'upi']),
  tipAmount: z.number().min(0).max(100_000).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const verifySchema = z.object({
  razorpay_payment_id: z.string().min(1).max(100),
  razorpay_order_id: z.string().min(1).max(100),
  razorpay_signature: z.string().min(1).max(200),
});

export const statusQuerySchema = z.object({
  id: uuidSchema,
});

/** Parse and validate a request body against a Zod schema. Returns [data, null] or [null, errorResponse]. */
export function validateBody<T extends z.ZodType>(
  schema: T,
  body: unknown
): { data: z.infer<T>; error: null } | { data: null; error: string } {
  const result = schema.safeParse(body);
  if (!result.success) {
    const firstError = result.error.issues[0];
    return {
      data: null,
      error: `Validation error: ${firstError.path.join('.')} - ${firstError.message}`,
    };
  }
  return { data: result.data, error: null };
}
