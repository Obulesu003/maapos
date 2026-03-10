import { NextRequest } from 'next/server';
import { getRazorpayConfig, razorpayAuthHeader, errorResponse, jsonResponse } from '../../../payments/_helpers';
import { checkRateLimit } from '../../../payments/_rate-limit';

export const POST = async (request: NextRequest) => {
  try {
    const rateLimited = checkRateLimit(request, 'guest-create-order', { limit: 5, windowSeconds: 60 });
    if (rateLimited) return rateLimited;

    const body = await request.json();
    const { amount, guestPhone, guestName, outletId, items } = body;

    // Validate
    if (!amount || typeof amount !== 'number' || amount <= 0 || amount > 100000) {
      return errorResponse('Invalid amount. Must be between 1 and 100000 INR.');
    }

    // Server-side cart total validation — prevents a client from crafting a ₹1 Razorpay
    // order while submitting a full cart, since Razorpay only charges what is in this order.
    if (items && Array.isArray(items) && items.length > 0) {
      const calculatedAmount = items.reduce((sum: number, item: any) =>
        sum + (Number(item.unitPrice || 0) * Number(item.quantity || 0)), 0
      );
      // Allow up to 30% difference for night surcharge, tips, etc.
      if (calculatedAmount > 0 && Math.abs(amount - calculatedAmount) > calculatedAmount * 0.3) {
        return errorResponse('Payment amount does not match cart total', 400);
      }
    }
    if (!guestPhone || !/^\d{10}$/.test(String(guestPhone))) {
      return errorResponse('guestPhone required (10 digits).');
    }
    if (!guestName || String(guestName).trim().length === 0) {
      return errorResponse('guestName required.');
    }
    if (!outletId || String(outletId).trim().length === 0) {
      return errorResponse('outletId required.');
    }

    const { keyId, keySecret } = getRazorpayConfig();
    const amountInPaisa = Math.round(amount * 100);

    const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': razorpayAuthHeader(keyId, keySecret),
      },
      body: JSON.stringify({
        amount: amountInPaisa,
        currency: 'INR',
        receipt: `guest_${Date.now()}`,
        notes: { guestName, guestPhone, outletId },
      }),
    });

    if (!rzpResponse.ok) {
      const errData = await rzpResponse.json().catch(() => ({}));
      console.error('[GuestCreateOrder] Razorpay error:', errData);
      return errorResponse('Failed to create payment order', 502);
    }

    const rzpOrder = await rzpResponse.json();

    return jsonResponse({
      razorpayOrderId: rzpOrder.id,
      amount,
      currency: 'INR',
      keyId,  // Safe to return — this is the PUBLIC key (NEXT_PUBLIC_RAZORPAY_KEY_ID)
    });
  } catch (err: unknown) {
    console.error('[GuestCreateOrder] Unexpected error:', err);
    return errorResponse('Internal server error', 500);
  }
};
