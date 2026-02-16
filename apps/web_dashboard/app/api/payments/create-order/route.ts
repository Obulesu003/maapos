/**
 * POST /api/payments/create-order
 *
 * Creates a Razorpay order and a pending payment_transactions record.
 * Called before opening the Razorpay checkout modal.
 *
 * Body: { amount: number (INR), orderId?: string, metadata?: object, idempotencyKey?: string }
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
import { withApiAuth, AuthenticatedUser } from '../_middleware';
import { createOrderSchema, validateBody } from '../_schemas';
import { checkRateLimit, RATE_LIMITS } from '../_rate-limit';

async function handler(request: NextRequest, user: AuthenticatedUser) {
  try {
    // Rate limit
    const rateLimited = checkRateLimit(request, 'create-order', RATE_LIMITS['create-order']);
    if (rateLimited) return rateLimited;

    const body = await request.json();
    const { data: validated, error: validationError } = validateBody(createOrderSchema, body);

    if (validationError) {
      return errorResponse(validationError);
    }

    const { amount, orderId, metadata, idempotencyKey } = validated;

    const { keyId, keySecret } = getRazorpayConfig();
    const supabase = getSupabase();

    // If orderId provided, verify amount against DB order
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
        // Allow small floating-point tolerance (1 paisa)
        if (Math.abs(order.total - amount) > 0.01) {
          return errorResponse(
            'Amount does not match order total. Expected: ' + order.total,
            400
          );
        }
      }
    }

    // Idempotency check
    if (idempotencyKey) {
      const { data: existing } = await supabase
        .from('payment_transactions')
        .select('id, razorpay_order_id, status')
        .eq('idempotency_key', idempotencyKey)
        .single();

      if (existing) {
        return jsonResponse({
          transactionId: existing.id,
          razorpayOrderId: existing.razorpay_order_id,
          amount,
          currency: 'INR',
          status: existing.status,
          idempotent: true,
        });
      }
    }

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
      return errorResponse('Failed to create order on payment gateway', 502);
    }

    const rzpOrder = await rzpResponse.json();

    // Persist a pending transaction record
    const insertData: Record<string, unknown> = {
      order_id: orderId || null,
      outlet_id: user.outletId,
      razorpay_order_id: rzpOrder.id,
      amount,
      currency: 'INR',
      status: 'pending',
      metadata: metadata || {},
      created_by: user.userId,
    };
    if (idempotencyKey) {
      insertData.idempotency_key = idempotencyKey;
    }

    const { data: txn, error: txnError } = await supabase
      .from('payment_transactions')
      .insert(insertData)
      .select('id')
      .single();

    if (txnError) {
      console.error('[CreateOrder] DB insert error:', txnError);
      return jsonResponse({
        transactionId: null,
        razorpayOrderId: rzpOrder.id,
        amount,
        currency: 'INR',
        status: 'created',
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
    return errorResponse('Internal server error', 500);
  }
}

export const POST = withApiAuth(handler);
