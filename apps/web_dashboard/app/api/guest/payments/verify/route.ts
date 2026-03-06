import { NextRequest } from 'next/server';
import crypto from 'crypto';
import { getRazorpayConfig, errorResponse, jsonResponse } from '../../../payments/_helpers';
import { checkRateLimit } from '../../../payments/_rate-limit';

export const POST = async (request: NextRequest) => {
  try {
    const rateLimited = checkRateLimit(request, 'guest-verify', { limit: 10, windowSeconds: 60 });
    if (rateLimited) return rateLimited;

    const body = await request.json();
    const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = body;

    if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
      return errorResponse('razorpay_payment_id, razorpay_order_id, and razorpay_signature are required.');
    }

    const { keySecret } = getRazorpayConfig();

    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    let isValid = false;
    try {
      isValid = crypto.timingSafeEqual(
        Buffer.from(expectedSignature, 'utf-8'),
        Buffer.from(razorpay_signature, 'utf-8')
      );
    } catch {
      isValid = false;
    }

    if (!isValid) {
      console.warn('[GuestVerify] Invalid signature for order:', razorpay_order_id);
      return jsonResponse(
        { success: false, verified: false, message: 'Payment verification failed' },
        400
      );
    }

    return jsonResponse({
      success: true,
      verified: true,
      razorpay_payment_id,
      message: 'Payment verified successfully',
    });
  } catch (err: unknown) {
    console.error('[GuestVerify] Unexpected error:', err);
    return errorResponse('Internal server error', 500);
  }
};
