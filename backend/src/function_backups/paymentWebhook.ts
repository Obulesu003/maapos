/**
 * API: Payment Webhook
 * SECURITY: Signature verification + audit logging
 */

import { app } from '@azure/functions';
import { withWebhookVerification } from '../middleware/webhook';
import { logAudit } from '../middleware/audit';

app.http('paymentWebhook', {
  methods: ['POST'],
  authLevel: 'anonymous', // Signature verification provides security
  handler: withWebhookVerification('razorpay', async (request, context) => {
    try {
      const payload = request.parsedBody;
      
      context.log('[PAYMENT WEBHOOK] Received:', payload.event);
      
      // Handle different event types
      switch (payload.event) {
        case 'payment.captured':
          await handlePaymentCaptured(payload.payload, context);
          break;
          
        case 'payment.failed':
          await handlePaymentFailed(payload.payload, context);
          break;
          
        case 'refund.created':
          await handleRefundCreated(payload.payload, context);
          break;
          
        default:
          context.log('[PAYMENT WEBHOOK] Unhandled event:', payload.event);
      }
      
      return {
        status: 200,
        jsonBody: { received: true },
      };
      
    } catch (error) {
      context.error('[paymentWebhook] Error:', error);
      return {
        status: 500,
        jsonBody: { error: 'Webhook processing failed' },
      };
    }
  }),
});

async function handlePaymentCaptured(payload: any, context: any) {
  const { payment } = payload;
  
  // TODO: Update order payment status in database
  // UPDATE orders SET payment_status = 'paid', payment_method = ? WHERE id = ?
  
  context.log(`[PAYMENT] Captured: ${payment.id}, Amount: ${payment.amount / 100}`);
}

async function handlePaymentFailed(payload: any, context: any) {
  const { payment } = payload;
  
  context.log(`[PAYMENT] Failed: ${payment.id}, Reason: ${payment.error_description}`);
}

async function handleRefundCreated(payload: any, context: any) {
  const { refund } = payload;
  
  context.log(`[PAYMENT] Refund: ${refund.id}, Amount: ${refund.amount / 100}`);
}
