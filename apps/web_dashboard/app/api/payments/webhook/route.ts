/**
 * POST /api/payments/webhook
 *
 * Razorpay webhook handler.
 * Verifies webhook signature using HMAC SHA256 of the raw request body
 * signed with the webhook secret (RAZORPAY_WEBHOOK_SECRET).
 *
 * Events handled:
 * - payment.captured  -> mark transaction as captured
 * - payment.failed    -> mark transaction as failed
 * - refund.created    -> update refund info
 * - order.paid        -> mark transaction as paid
 *
 * Razorpay sends the signature in the X-Razorpay-Signature header.
 */

import { NextRequest } from 'next/server';
import crypto from 'crypto';
import { getSupabase, jsonResponse, errorResponse } from '../_helpers';

export async function POST(request: NextRequest) {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      console.error('[Webhook] RAZORPAY_WEBHOOK_SECRET not configured');
      return errorResponse('Webhook not configured', 500);
    }

    // Read raw body for signature verification
    const rawBody = await request.text();
    const receivedSignature = request.headers.get('x-razorpay-signature');

    if (!receivedSignature) {
      return errorResponse('Missing webhook signature', 401);
    }

    // Verify webhook signature
    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    let isValid = false;
    try {
      isValid = crypto.timingSafeEqual(
        Buffer.from(expectedSignature, 'utf-8'),
        Buffer.from(receivedSignature, 'utf-8')
      );
    } catch {
      isValid = false;
    }

    if (!isValid) {
      console.warn('[Webhook] Invalid signature');
      return errorResponse('Invalid webhook signature', 401);
    }

    // Parse the verified payload
    const event = JSON.parse(rawBody);
    const eventType = event.event;

    console.log(`[Webhook] Received event: ${eventType}`);

    const supabase = getSupabase();

    switch (eventType) {
      case 'payment.captured': {
        const payment = event.payload.payment.entity;
        await supabase
          .from('payment_transactions')
          .update({
            status: 'captured',
            razorpay_payment_id: payment.id,
            method: payment.method || 'card',
            metadata: {
              webhook_event: eventType,
              payment_method_detail: payment.method,
              bank: payment.bank,
              wallet: payment.wallet,
              vpa: payment.vpa,
              email: payment.email,
              contact: payment.contact,
              captured_at: new Date().toISOString(),
            },
          })
          .eq('razorpay_order_id', payment.order_id);
        break;
      }

      case 'payment.failed': {
        const payment = event.payload.payment.entity;
        await supabase
          .from('payment_transactions')
          .update({
            status: 'failed',
            razorpay_payment_id: payment.id,
            metadata: {
              webhook_event: eventType,
              error_code: payment.error_code,
              error_description: payment.error_description,
              error_reason: payment.error_reason,
              failed_at: new Date().toISOString(),
            },
          })
          .eq('razorpay_order_id', payment.order_id);
        break;
      }

      case 'payment.authorized': {
        const payment = event.payload.payment.entity;
        await supabase
          .from('payment_transactions')
          .update({
            status: 'authorized',
            razorpay_payment_id: payment.id,
            method: payment.method || 'card',
          })
          .eq('razorpay_order_id', payment.order_id);
        break;
      }

      case 'refund.created': {
        const refund = event.payload.refund.entity;
        const refundAmountInr = refund.amount / 100; // Convert paisa to INR
        await supabase
          .from('payment_transactions')
          .update({
            status: 'refunded',
            refund_id: refund.id,
            refund_amount: refundAmountInr,
            refund_reason: refund.notes?.reason || 'Refund via dashboard',
          })
          .eq('razorpay_payment_id', refund.payment_id);
        break;
      }

      case 'order.paid': {
        const order = event.payload.order.entity;
        // Ensure transaction is marked as captured when order is fully paid
        await supabase
          .from('payment_transactions')
          .update({ status: 'captured' })
          .eq('razorpay_order_id', order.id)
          .eq('status', 'pending'); // Only update if still pending
        break;
      }

      default:
        console.log(`[Webhook] Unhandled event type: ${eventType}`);
    }

    // Always return 200 to acknowledge receipt (prevents Razorpay retries)
    return jsonResponse({ received: true, event: eventType });
  } catch (err: any) {
    console.error('[Webhook] Processing error:', err);
    // Return 200 even on error to prevent Razorpay from retrying
    // (we log the error for investigation)
    return jsonResponse({ received: true, error: 'Processing error logged' });
  }
}
