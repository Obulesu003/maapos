/**
 * GET /api/payments/status?id=<transaction_id>
 *
 * Returns the current status of a payment transaction.
 */

import { NextRequest } from 'next/server';
import { getSupabase, errorResponse, jsonResponse } from '../_helpers';

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get('id');

    if (!id) {
      return errorResponse('Query parameter "id" is required');
    }

    const supabase = getSupabase();

    const { data: txn, error } = await supabase
      .from('payment_transactions')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !txn) {
      return errorResponse('Transaction not found', 404);
    }

    return jsonResponse({
      id: txn.id,
      orderId: txn.order_id,
      status: txn.status,
      amount: parseFloat(txn.amount),
      currency: txn.currency,
      method: txn.method,
      tipAmount: parseFloat(txn.tip_amount || '0'),
      razorpayPaymentId: txn.razorpay_payment_id,
      razorpayOrderId: txn.razorpay_order_id,
      refundId: txn.refund_id,
      refundAmount: txn.refund_amount ? parseFloat(txn.refund_amount) : null,
      createdAt: txn.created_at,
      updatedAt: txn.updated_at,
    });
  } catch (err: any) {
    console.error('[PaymentStatus] Error:', err);
    return errorResponse(err.message || 'Internal server error', 500);
  }
}
