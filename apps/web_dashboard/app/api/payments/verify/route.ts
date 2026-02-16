/**
 * POST /api/payments/verify
 *
 * Verifies Razorpay payment signature using HMAC SHA256.
 * This MUST happen server-side - the client should never have access to key_secret.
 *
 * Body: { razorpay_payment_id, razorpay_order_id, razorpay_signature }
 * Returns: { success, transactionId?, status?, message }
 */

import { NextRequest } from 'next/server';
import crypto from 'crypto';
import {
  getSupabase,
  getRazorpayConfig,
  errorResponse,
  jsonResponse,
} from '../_helpers';
import { withApiAuth, AuthenticatedUser } from '../_middleware';
import { verifySchema, validateBody } from '../_schemas';
import { checkRateLimit, RATE_LIMITS } from '../_rate-limit';

async function handler(request: NextRequest, _user: AuthenticatedUser) {
  try {
    // Rate limit
    const rateLimited = checkRateLimit(request, 'verify', RATE_LIMITS['verify']);
    if (rateLimited) return rateLimited;

    const body = await request.json();
    const { data: validated, error: validationError } = validateBody(verifySchema, body);

    if (validationError) {
      return errorResponse(validationError);
    }

    const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = validated;

    const { keySecret } = getRazorpayConfig();
    const supabase = getSupabase();

    // Compute expected signature
    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    // Timing-safe comparison to prevent timing attacks
    let isValid = false;
    try {
      isValid = crypto.timingSafeEqual(
        Buffer.from(expectedSignature, 'utf-8'),
        Buffer.from(razorpay_signature, 'utf-8')
      );
    } catch {
      // Length mismatch means invalid signature
      isValid = false;
    }

    if (!isValid) {
      console.warn('[VerifyPayment] Invalid signature for order:', razorpay_order_id);

      // Mark transaction as failed
      await supabase
        .from('payment_transactions')
        .update({
          status: 'failed',
          razorpay_payment_id,
          razorpay_signature,
          metadata: { verification_failed: true, verified_at: new Date().toISOString() },
        })
        .eq('razorpay_order_id', razorpay_order_id);

      return jsonResponse(
        { success: false, message: 'Payment verification failed' },
        400
      );
    }

    // Signature valid - mark as captured
    const { data: txn, error: updateError } = await supabase
      .from('payment_transactions')
      .update({
        razorpay_payment_id,
        razorpay_signature,
        status: 'captured',
        method: 'card',
      })
      .eq('razorpay_order_id', razorpay_order_id)
      .select('id')
      .single();

    if (updateError) {
      console.error('[VerifyPayment] DB update error:', updateError);
    }

    return jsonResponse({
      success: true,
      transactionId: txn?.id || null,
      status: 'captured',
      message: 'Payment verified successfully',
    });
  } catch (err: any) {
    console.error('[VerifyPayment] Unexpected error:', err);
    return errorResponse('Internal server error', 500);
  }
}

export const POST = withApiAuth(handler);
