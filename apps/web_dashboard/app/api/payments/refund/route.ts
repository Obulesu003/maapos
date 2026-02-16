/**
 * POST /api/payments/refund
 *
 * Processes a refund via Razorpay Refunds API.
 * Supports partial refunds (specify amount) or full refunds.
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

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { transactionId, amount, reason } = body;

    if (!transactionId) {
      return errorResponse('transactionId is required');
    }

    const { keyId, keySecret } = getRazorpayConfig();
    const supabase = getSupabase();

    // Fetch the transaction
    const { data: txn, error: fetchError } = await supabase
      .from('payment_transactions')
      .select('*')
      .eq('id', transactionId)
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
      return errorResponse('Transaction has already been refunded');
    }

    if (txn.status !== 'captured') {
      return errorResponse(`Cannot refund a payment with status: ${txn.status}. Only captured payments can be refunded.`);
    }

    // Determine refund amount
    const refundAmountInr = amount && amount > 0 ? Math.min(amount, txn.amount) : txn.amount;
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
          },
        }),
      }
    );

    if (!rzpResponse.ok) {
      const errData = await rzpResponse.json().catch(() => ({}));
      console.error('[Refund] Razorpay API error:', errData);
      return errorResponse(
        errData.error?.description || 'Refund failed at payment gateway',
        502
      );
    }

    const refundData = await rzpResponse.json();

    // Update transaction record
    const newStatus = refundAmountInr >= txn.amount ? 'refunded' : 'captured'; // partial stays captured
    await supabase
      .from('payment_transactions')
      .update({
        status: newStatus,
        refund_id: refundData.id,
        refund_amount: (txn.refund_amount || 0) + refundAmountInr,
        refund_reason: reason || 'Refund requested',
      })
      .eq('id', transactionId);

    return jsonResponse({
      success: true,
      refundId: refundData.id,
      status: newStatus,
      refundedAmount: refundAmountInr,
      message: refundAmountInr >= txn.amount
        ? 'Full refund processed successfully'
        : `Partial refund of INR ${refundAmountInr} processed successfully`,
    });
  } catch (err: any) {
    console.error('[Refund] Unexpected error:', err);
    return errorResponse(err.message || 'Internal server error', 500);
  }
}
