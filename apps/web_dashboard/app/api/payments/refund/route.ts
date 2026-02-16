/**
 * POST /api/payments/refund
 *
 * Processes a refund via Razorpay Refunds API.
 * Requires manager+ role. Supports partial refunds.
 * Validates cumulative refund does not exceed original amount.
 *
 * Body: { transactionId: string, amount?: number (INR), reason?: string }
 * Returns: { success, refundId?, status?, message }
 */

import { NextRequest } from 'next/server';
import {
  getSupabase,
  getRazorpayConfig,
  razorpayAuthHeader,
  errorResponse,
  jsonResponse,
} from '../_helpers';
import { withApiAuth, AuthenticatedUser } from '../_middleware';
import { refundSchema, validateBody } from '../_schemas';
import { checkRateLimit, RATE_LIMITS } from '../_rate-limit';

async function handler(request: NextRequest, user: AuthenticatedUser) {
  try {
    // Rate limit
    const rateLimited = checkRateLimit(request, 'refund', RATE_LIMITS['refund']);
    if (rateLimited) return rateLimited;

    const body = await request.json();
    const { data: validated, error: validationError } = validateBody(refundSchema, body);

    if (validationError) {
      return errorResponse(validationError);
    }

    const { transactionId, amount, reason } = validated;

    const { keyId, keySecret } = getRazorpayConfig();
    const supabase = getSupabase();

    // Fetch the transaction scoped to outlet
    const { data: txn, error: fetchError } = await supabase
      .from('payment_transactions')
      .select('*')
      .eq('id', transactionId)
      .eq('outlet_id', user.outletId)
      .single();

    if (fetchError || !txn) {
      return errorResponse('Transaction not found', 404);
    }

    if (!txn.razorpay_payment_id) {
      return errorResponse(
        'Cannot refund: no Razorpay payment ID. For cash/offline payments, use manual refund process.'
      );
    }

    if (txn.status === 'refunded') {
      return errorResponse('Transaction has already been fully refunded');
    }

    if (txn.status !== 'captured') {
      return errorResponse(
        'Cannot refund a payment with status: ' + txn.status + '. Only captured payments can be refunded.'
      );
    }

    // Calculate cumulative refund and validate
    const previousRefunds = txn.refund_amount || 0;
    const remainingRefundable = txn.amount - previousRefunds;

    if (remainingRefundable <= 0) {
      return errorResponse('Transaction has already been fully refunded');
    }

    const refundAmountInr = amount && amount > 0
      ? Math.min(amount, remainingRefundable)
      : remainingRefundable;

    const refundAmountPaisa = Math.round(refundAmountInr * 100);

    // Call Razorpay Refunds API
    const rzpResponse = await fetch(
      `https://api.razorpay.com/v1/payments/${txn.razorpay_payment_id}/refund`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': razorpayAuthHeader(keyId, keySecret),
        },
        body: JSON.stringify({
          amount: refundAmountPaisa,
          notes: {
            reason: reason || 'Refund requested',
            transaction_id: transactionId,
            refunded_by: user.userId,
          },
        }),
      }
    );

    if (!rzpResponse.ok) {
      const errData = await rzpResponse.json().catch(() => ({}));
      console.error('[Refund] Razorpay API error:', errData);
      return errorResponse('Refund failed at payment gateway', 502);
    }

    const refundData = await rzpResponse.json();

    // Update transaction record
    const totalRefunded = previousRefunds + refundAmountInr;
    const newStatus = totalRefunded >= txn.amount ? 'refunded' : 'captured';

    await supabase
      .from('payment_transactions')
      .update({
        status: newStatus,
        refund_id: refundData.id,
        refund_amount: totalRefunded,
        refund_reason: reason || 'Refund requested',
      })
      .eq('id', transactionId);

    return jsonResponse({
      success: true,
      refundId: refundData.id,
      status: newStatus,
      refundedAmount: refundAmountInr,
      totalRefunded,
      message: totalRefunded >= txn.amount
        ? 'Full refund processed successfully'
        : `Partial refund of INR ${refundAmountInr} processed successfully`,
    });
  } catch (err: any) {
    console.error('[Refund] Unexpected error:', err);
    return errorResponse('Internal server error', 500);
  }
}

export const POST = withApiAuth(handler, { requiredRoles: ['manager'] });
