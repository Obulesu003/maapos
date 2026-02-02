import { app } from '@azure/functions';
import { db, orders, orderItems } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { eq, and, sql } from 'drizzle-orm';

app.http('getAnalytics', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: withAuth(async (request: AuthenticatedRequest, context) => {
    const outletId = getOutletId(request);
    const period = request.query.get('period') || 'today'; // today, week, month

    try {
      // Start Date Logic
      const now = new Date();
      let startDate = new Date();
      startDate.setHours(0,0,0,0); // Today start

      if (period === 'week') {
         startDate.setDate(now.getDate() - 7);
      } else if (period === 'month') {
         startDate.setMonth(now.getMonth() - 1);
      }

      // 1. Total Sales & Orders
      const salesResult = await db
        .select({
          totalSales: sql<number>`sum(${orders.totalAmount})`,
          count: sql<number>`count(${orders.id})`,
        })
        .from(orders)
        .where(
          and(
            eq(orders.outletId, outletId),
            sql`${orders.createdAt} >= ${startDate.toISOString()}`
          )
        );

      const totalSales = Number(salesResult[0]?.totalSales || 0);
      const orderCount = Number(salesResult[0]?.count || 0);
      const avgOrderValue = orderCount > 0 ? Math.round(totalSales / orderCount) : 0;

      // 2. Mocking Hourly Data & Top Items (Complex queries for MVP, can expand later)
      // For now, let's return the real Summary stats and keeping lists mock-ish or empty to prevent crash
      // or implement basic Top Items query.

      // Top Items
      // Ideally: group orderItems by product, sum quantity/price.
      
      return {
        status: 200,
        jsonBody: {
          todaySales: totalSales,
          yesterdaySales: 0, // Need comparative query
          ordersToday: orderCount,
          avgOrderValue: avgOrderValue,
          topItems: [], // TODO: Implement Top Items aggregation
          worstItems: [],
          hourlyData: [], // TODO: Implement Hourly aggregation
        },
      };

    } catch (error) {
      context.error('[getAnalytics] Error:', error);
      return {
        status: 500,
        jsonBody: { error: 'Failed to fetch analytics' },
      };
    }
  }, ['manager', 'admin']), // Only admin/manager
});
