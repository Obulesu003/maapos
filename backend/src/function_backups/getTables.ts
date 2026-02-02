import { app } from '@azure/functions';
import { db, tables } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { eq } from 'drizzle-orm';

app.http('getTables', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: withAuth(async (request: AuthenticatedRequest, context) => {
    const outletId = getOutletId(request);

    try {
      const list = await db
        .select()
        .from(tables)
        .where(outletId ? eq(tables.outletId, outletId) : undefined)
        .orderBy(tables.name);

      return {
        status: 200,
        jsonBody: list,
      };
    } catch (error) {
      context.error('[getTables] Error:', error);
      return {
        status: 500,
        jsonBody: { error: 'Failed to fetch tables' },
      };
    }
  }, ['waiter', 'captain', 'manager', 'admin']),
});
