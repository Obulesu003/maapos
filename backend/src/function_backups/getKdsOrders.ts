import { app } from '@azure/functions';
import { db, orderItems, orders, tables, staff } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { eq, and, ne } from 'drizzle-orm';

app.http('getKdsOrders', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: withAuth(async (request: AuthenticatedRequest, context) => {
    const outletId = getOutletId(request);
    const station = request.query.get('station'); // e.g. 'hot', 'cold'

    try {
      // Fetch pending order items
      // Ideally we join with Orders to get Table Name and Waiter Name
      // Drizzle join syntax depends on relations setup. Using manual join via explicit query if needed, 
      // or just fetching all and mapping if relations aren't handy in this file context.
      // Given previous files, relations might not be fully set up for implicit query.
      // Let's rely on simple select with where clause for now, or raw query if needed.
      // Actually, we need Table Name.
      
      // Let's assume we fetch open orders first.
      
      // Simplified approach: Fetch latest 50 pending items joined with order details.
      // Since Drizzle query builder is robust, let's try to construct a joined result.
      
      const result = await db.select({
        id: orderItems.id,
        itemName: orderItems.productName,
        quantity: orderItems.quantity,
        notes: orderItems.notes,
        kotStatus: orderItems.kotStatus,
        placedAt: orderItems.createdAt,
        tableId: orders.tableId,
        orderNumber: orders.orderNumber,
        waiterId: orders.staffId,
        // We would need to join tables and staff to get names, 
        // but for MVP let's return IDs and let frontend invoke cache or separate calls if needed, 
        // OR better: do a quick lookup.
      })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(
        and(
          eq(orders.outletId, outletId),
          ne(orderItems.kotStatus, 'served'), // Fetch pending/preparing
          station ? eq(orderItems.kitchenStation, station) : undefined
        )
      );

      // We need to group these by Order to display as "Tickets"
      // Grouping logic can happen here or frontend.
      // Let's return flat list for flexibility.
      
      return {
        status: 200,
        jsonBody: result,
      };
    } catch (error) {
      context.error('[getKdsOrders] Error:', error);
      return {
        status: 500,
        jsonBody: { error: 'Failed to fetch KDS orders' },
      };
    }
  }, ['waiter', 'captain', 'manager', 'admin']),
});
