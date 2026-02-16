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

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { orderId, amount, method, tipAmount, metadata } = body;

    if (!amount || typeof amount !== 'number' || amount <= 0) {
      return errorResponse('Invalid amount: must be a positive number');
    }

    if (!method || !['cash', 'upi'].includes(method)) {
      return errorResponse('Invalid method: must be "cash" or "upi"');
    }

    const supabase = getSupabase();

    const { data: txn, error } = await supabase
      .from('payment_transactions')
      .insert({
        order_id: orderId || null,
        amount,
        currency: 'INR',
        method,
        status: 'captured', // Offline payments are immediately captured
        tip_amount: tipAmount || 0,
        metadata: metadata || {},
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
    return errorResponse(err.message || 'Internal server error', 500);
  }
}
