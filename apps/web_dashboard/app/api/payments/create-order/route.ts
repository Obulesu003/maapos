/**
 * POST /api/payments/create-order
 *
 * Creates a Razorpay order and a pending payment_transactions record.
 * Called before opening the Razorpay checkout modal.
 *
 * Body: { amount: number (INR), orderId?: string, metadata?: object }
 * Returns: { transactionId, razorpayOrderId, amount, currency, status }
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
    const { amount, orderId, metadata } = body;

    if (!amount || typeof amount !== 'number' || amount <= 0) {
      return errorResponse('Invalid amount: must be a positive number');
    }

    const { keyId, keySecret } = getRazorpayConfig();
    const supabase = getSupabase();

    // Razorpay expects amount in paisa (1 INR = 100 paisa)
    const amountInPaisa = Math.round(amount * 100);

    // Create order on Razorpay
    const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': razorpayAuthHeader(keyId, keySecret),
      },
      body: JSON.stringify({
        amount: amountInPaisa,
        currency: 'INR',
        receipt: orderId || `rcpt_${Date.now()}`,
        notes: metadata || {},
      }),
    });

    if (!rzpResponse.ok) {
      const errData = await rzpResponse.json().catch(() => ({}));
      console.error('[CreateOrder] Razorpay API error:', errData);
      return errorResponse(
        errData.error?.description || 'Failed to create order on payment gateway',
        502
      );
    }

    const rzpOrder = await rzpResponse.json();

    // Persist a pending transaction record
    const { data: txn, error: txnError } = await supabase
      .from('payment_transactions')
      .insert({
        order_id: orderId || null,
        razorpay_order_id: rzpOrder.id,
        amount,
        currency: 'INR',
        status: 'pending',
        metadata: metadata || {},
      })
      .select('id')
      .single();

    if (txnError) {
      console.error('[CreateOrder] DB insert error:', txnError);
      // Razorpay order exists but DB record failed. Return order anyway
      // so the customer can still pay. The webhook will reconcile.
      return jsonResponse({
        transactionId: null,
        razorpayOrderId: rzpOrder.id,
        amount,
        currency: 'INR',
        status: 'created',
        warning: 'Transaction record could not be saved; webhook will reconcile.',
      });
    }

    return jsonResponse({
      transactionId: txn.id,
      razorpayOrderId: rzpOrder.id,
      amount,
      currency: 'INR',
      status: 'created',
    });
  } catch (err: any) {
    console.error('[CreateOrder] Unexpected error:', err);
    return errorResponse(err.message || 'Internal server error', 500);
  }
}
