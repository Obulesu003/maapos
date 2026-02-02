import { app } from '@azure/functions';
import { db, customers } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { eq, desc } from 'drizzle-orm';

app.http('getCustomers', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: withAuth(async (request: AuthenticatedRequest, context) => {
    // Admin/Manager typically views list. Waiter might search.
    const outletId = getOutletId(request);

    try {
      const list = await db
        .select()
        .from(customers)
        .where(outletId ? eq(customers.outletId, outletId) : undefined)
        .orderBy(desc(customers.totalSpent)); // Sort by high value customers

      return {
        status: 200,
        jsonBody: list,
      };
    } catch (error) {
      context.error('[getCustomers] Error:', error);
      return {
        status: 500,
        jsonBody: { error: 'Failed to fetch customers' },
      };
    }
  }, ['waiter', 'captain', 'manager', 'admin']),
});
