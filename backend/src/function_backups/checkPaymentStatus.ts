/**
 * API: Check Payment Status
 * SECURITY: Protected with auth middleware
 */

import { app } from '@azure/functions';
import { withAuth, AuthenticatedRequest } from '../middleware/auth';

const checkPaymentStatusHandler = withAuth(async (request: AuthenticatedRequest, context) => {
    const orderId = new URL(request.url).searchParams.get('orderId');
    
    if (!orderId) {
      return {
        status: 400,
        jsonBody: { error: 'orderId is required' },
      };
    }

    try {
      // TODO: Replace with real DB query
      // SELECT status FROM Payments WHERE orderId = ?
      
      // Simulation for demo
      const isPaid = Math.random() > 0.7;

      return {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
        jsonBody: {
          orderId: orderId,
          status: isPaid ? 'SUCCESS' : 'PENDING',
          message: isPaid ? 'Payment Verified by Bank' : 'Waiting for Customer...',
        },
      };
    } catch (error) {
      context.error('[checkPaymentStatus] Error:', error);
      return {
        status: 500,
        jsonBody: { error: 'Failed to check payment status' },
      };
    }
}, ['waiter', 'captain', 'manager', 'admin']);

app.http('checkPaymentStatus', {
  methods: ['GET'],
  authLevel: 'anonymous', // Auth handled by middleware
  handler: checkPaymentStatusHandler,
});

export { checkPaymentStatusHandler };
