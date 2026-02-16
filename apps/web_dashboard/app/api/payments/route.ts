/**
 * /api/payments - Base route (informational only)
 *
 * Requires authentication to prevent endpoint enumeration.
 */

import { NextRequest } from 'next/server';
import { jsonResponse } from './_helpers';
import { withApiAuth, AuthenticatedUser } from './_middleware';

async function handler(_request: NextRequest, _user: AuthenticatedUser) {
  return jsonResponse({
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

export const GET = withApiAuth(handler);
