import { app } from '@azure/functions';
import { db, discounts } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { eq, and } from 'drizzle-orm';

app.http('getDiscounts', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: withAuth(async (request: AuthenticatedRequest, context) => {
    const outletId = getOutletId(request);

    try {
      const list = await db
        .select()
        .from(discounts)
        .where(
          and(
            eq(discounts.outletId, outletId),
            eq(discounts.isActive, true)
          )
        );

      return {
        status: 200,
        jsonBody: list,
      };
    } catch (error) {
      context.error('[getDiscounts] Error:', error);
      return {
        status: 500,
        jsonBody: { error: 'Failed to fetch discounts' },
      };
    }
  }, ['waiter', 'captain', 'manager', 'admin']),
});
