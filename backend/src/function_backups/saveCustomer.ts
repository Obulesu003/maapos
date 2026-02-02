import { app } from '@azure/functions';
import { db, customers } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { eq } from 'drizzle-orm';

app.http('saveCustomer', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: withAuth(async (request: AuthenticatedRequest, context) => {
    const outletId = getOutletId(request);

    try {
      const body = await request.json() as { phone: string; name?: string };
      const { phone, name } = body;

      if (!phone) return { status: 400, jsonBody: { error: 'Phone number required' } };

      // Check if exists
      const existing = await db
        .select()
        .from(customers)
        .where(eq(customers.phone, phone))
        .limit(1);

      if (existing.length > 0) {
        // Return existing
        return { status: 200, jsonBody: existing[0] };
      }

      // Create new
      // Cast the insert values to match schema expectations if needed, or rely on correct column names
      const [newCustomer] = await db.insert(customers).values({
        outletId: outletId!, // Schema requires it, and we are authenticated. 
        phone,
        name: name || 'Guest',
        totalSpent: '0',
        loyaltyPoints: 0,
      }).returning();

      return {
        status: 201,
        jsonBody: newCustomer,
      };

    } catch (error) {
      context.error('[saveCustomer] Error:', error);
      return {
        status: 500,
        jsonBody: { error: 'Failed to save customer' },
      };
    }
  }, ['waiter', 'captain', 'manager', 'admin']),
});
