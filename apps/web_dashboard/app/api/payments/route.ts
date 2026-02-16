/**
 * /api/payments - Base route (informational only)
 *
 * Actual payment endpoints:
 * - POST /api/payments/create-order
 * - POST /api/payments/verify
 * - POST /api/payments/refund
 * - POST /api/payments/record-offline
 * - GET  /api/payments/status?id=xxx
 * - POST /api/payments/webhook (Razorpay webhooks)
 */

import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    service: 'MAA Payment Gateway',
    endpoints: [
      'POST /api/payments/create-order',
      'POST /api/payments/verify',
      'POST /api/payments/refund',
      'POST /api/payments/record-offline',
      'GET  /api/payments/status?id=<transaction_id>',
      'POST /api/payments/webhook',
    ],
  });
}
