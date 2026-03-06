/**
 * POST /api/guest/payments/create-order
 *
 * Public endpoint — no auth required (guests are unauthenticated).
 * Creates a Razorpay order for guest checkout.
 *
 * Body: { amount: number (INR), guestName: string, guestPhone: string }
 * Returns: { razorpayOrderId, amount, currency, keyId }
 */

import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

// Simple in-memory rate limiter (per IP, 10 requests per minute)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return false; // not limited
  }
  if (entry.count >= 10) return true; // limited
  entry.count++;
  return false;
}

function getClientIp(request: NextRequest): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    if (checkRateLimit(ip)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    const body = await request.json();
    const { amount, guestName, guestPhone } = body;

    // Validate
    if (!amount || typeof amount !== 'number' || amount <= 0 || amount > 100000) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 });
    }
    if (!guestPhone || typeof guestPhone !== 'string') {
      return NextResponse.json({ error: 'Guest phone required' }, { status: 400 });
    }

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    console.log('[GuestCreateOrder] keyId present:', !!keyId, 'keySecret present:', !!keySecret);

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: `Payment gateway not configured (keyId=${!!keyId}, secret=${!!keySecret})` },
        { status: 503 }
      );
    }

    // Amount in paisa
    const amountInPaisa = Math.round(amount * 100);

    const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');

    const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
      body: JSON.stringify({
        amount: amountInPaisa,
        currency: 'INR',
        receipt: `guest_${Date.now()}`,
        notes: {
          guest_name: guestName || 'Guest',
          guest_phone: guestPhone,
        },
      }),
    });

    if (!rzpResponse.ok) {
      const errData = await rzpResponse.json().catch(() => ({}));
      const rzpMsg = errData?.error?.description || errData?.error?.code || JSON.stringify(errData);
      console.error('[GuestCreateOrder] Razorpay error:', errData);
      return NextResponse.json(
        { error: `Payment gateway error: ${rzpMsg}` },
        { status: 502 }
      );
    }

    const rzpOrder = await rzpResponse.json();

    return NextResponse.json({
      razorpayOrderId: rzpOrder.id,
      amount,
      currency: 'INR',
      keyId,
    });
  } catch (err: any) {
    console.error('[GuestCreateOrder] Error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
