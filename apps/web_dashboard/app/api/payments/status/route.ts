/**
 * GET /api/payments/status?id=<transaction_id>
 *
 * Returns the current status of a payment transaction.
 * Scoped to the authenticated user's outlet.
 */

import { NextRequest } from 'next/server';
import { getSupabase, errorResponse, jsonResponse } from '../_helpers';
import { withApiAuth, AuthenticatedUser } from '../_middleware';
import { statusQuerySchema, validateBody } from '../_schemas';
import { checkRateLimit, RATE_LIMITS } from '../_rate-limit';

async function handler(request: NextRequest, user: AuthenticatedUser) {
  try {
    // Rate limit
    const rateLimited = checkRateLimit(request, 'status', RATE_LIMITS['status']);
    if (rateLimited) return rateLimited;

    const url = new URL(request.url);
    const id = url.searchParams.get('id');

    const { data: validated, error: validationError } = validateBody(statusQuerySchema, { id });

    if (validationError) {
      return errorResponse(validationError);
    }

    const supabase = getSupabase();

    // Scope query to user's outlet
    const { data: txn, error } = await supabase
      .from('payment_transactions')
      .select('id, order_id, status, amount, currency, method, tip_amount, razorpay_payment_id, razorpay_order_id, refund_id, refund_amount, created_at, updated_at')
      .eq('id', validated.id)
      .eq('outlet_id', user.outletId)
      .single();

    if (error || !txn) {
      return errorResponse('Transaction not found', 404);
    }

    // Return data without sensitive fields (no signature)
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
    return errorResponse('Internal server error', 500);
  }
}

export const GET = withApiAuth(handler);
