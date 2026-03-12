/**
 * POST /api/guest/payments/callback
 * Receives the payment result from Razorpay's embedded (redirect) checkout.
 * Verifies the signature and redirects to the cart page with signed params so
 * the client-side order creation can proceed safely.
 */
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getRazorpayConfig } from '../../../payments/_helpers';

export const POST = async (request: NextRequest) => {
  try {
    const body = await request.formData();
    const paymentId  = (body.get('razorpay_payment_id')  as string) || '';
    const orderId    = (body.get('razorpay_order_id')     as string) || '';
    const signature  = (body.get('razorpay_signature')    as string) || '';

    const origin = request.headers.get('origin') || process.env.NEXT_PUBLIC_APP_URL || '';

    if (!paymentId || !orderId || !signature) {
      return NextResponse.redirect(`${origin}/guest/cart?payment_failed=missing_params`);
    }

    const { keySecret } = getRazorpayConfig();

    const expected = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    let valid = false;
    try {
      valid = crypto.timingSafeEqual(
        Buffer.from(expected, 'utf-8'),
        Buffer.from(signature, 'utf-8')
      );
    } catch {
      valid = false;
    }

    if (!valid) {
      console.warn('[callback] Invalid signature for order:', orderId);
      return NextResponse.redirect(`${origin}/guest/cart?payment_failed=invalid_signature`);
    }

    // Signature verified — pass params to client-side cart page for order creation
    const params = new URLSearchParams({
      payment_done: '1',
      razorpay_payment_id: paymentId,
      razorpay_order_id: orderId,
      razorpay_signature: signature,
    });
    return NextResponse.redirect(`${origin}/guest/cart?${params.toString()}`);
  } catch (err) {
    console.error('[callback] Unexpected error:', err);
    const origin = request.headers.get('origin') || '';
    return NextResponse.redirect(`${origin}/guest/cart?payment_failed=server_error`);
  }
};
