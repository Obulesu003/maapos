/**
 * POST /api/payments/record-offline
 *
 * Records a cash or manually-verified UPI payment.
 * These payments don't go through Razorpay, but we still track them
 * in payment_transactions for unified reporting.
 *
 * Body: { orderId?: string, amount: number, method: 'cash' | 'upi', tipAmount?: number, metadata?: object }
 * Returns: { transactionId, status }
 */

import { NextRequest } from 'next/server';
import { getSupabase, errorResponse, jsonResponse } from '../_helpers';
import { withApiAuth, AuthenticatedUser } from '../_middleware';
import { recordOfflineSchema, validateBody } from '../_schemas';
import { checkRateLimit, RATE_LIMITS } from '../_rate-limit';

async function handler(request: NextRequest, user: AuthenticatedUser) {
  try {
    // Rate limit
    const rateLimited = checkRateLimit(request, 'record-offline', RATE_LIMITS['record-offline']);
    if (rateLimited) return rateLimited;

    const body = await request.json();
    const { data: validated, error: validationError } = validateBody(recordOfflineSchema, body);

    if (validationError) {
      return errorResponse(validationError);
    }

    const { orderId, amount, method, tipAmount, metadata } = validated;

    const supabase = getSupabase();

    // If orderId provided, verify it belongs to the user's outlet
    if (orderId) {
      const { data: order } = await supabase
        .from('orders')
        .select('total, outlet_id')
        .eq('id', orderId)
        .single();

      if (order) {
        if (order.outlet_id !== user.outletId) {
          return errorResponse('Order does not belong to your outlet', 403);
        }
        // Verify amount matches (with tolerance for tips)
        const baseAmount = amount - (tipAmount || 0);
        if (Math.abs(order.total - baseAmount) > 0.01 && Math.abs(order.total - amount) > 0.01) {
          return errorResponse(
            'Amount does not match order total. Expected: ' + order.total,
            400
          );
        }
      }
    }

    const { data: txn, error } = await supabase
      .from('payment_transactions')
      .insert({
        order_id: orderId || null,
        outlet_id: user.outletId,
        amount,
        currency: 'INR',
        method,
        status: 'captured', // Offline payments are immediately captured
        tip_amount: tipAmount || 0,
        metadata: metadata || {},
        created_by: user.userId,
      })
      .select('id, status')
      .single();

    if (error) {
      console.error('[RecordOffline] DB error:', error);
      return errorResponse('Failed to record payment transaction', 500);
    }

    return jsonResponse({
      transactionId: txn.id,
      status: txn.status,
    });
  } catch (err: any) {
    console.error('[RecordOffline] Unexpected error:', err);
    return errorResponse('Internal server error', 500);
  }
}

export const POST = withApiAuth(handler);
