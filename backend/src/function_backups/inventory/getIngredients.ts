import { app } from '@azure/functions';
import { db, stockItems } from '../../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../../middleware/auth';
import { eq, inArray, and } from 'drizzle-orm';

app.http('getIngredients', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: withAuth(async (request: AuthenticatedRequest, context) => {
    const outletId = getOutletId(request);

    try {
      // Fetch stock items that are 'ingredient' or 'both'
      const list = await db
        .select({
          id: stockItems.id,
          name: stockItems.name,
          category: stockItems.category,
          unit: stockItems.unit,
          currentStock: stockItems.currentStock,
          minStock: stockItems.minStock,
          costPerUnit: stockItems.costPrice, // Map costPrice to costPerUnit for frontend compatibility
        })
        .from(stockItems)
        .where(
          and(
            outletId ? eq(stockItems.outletId, outletId) : undefined
            // inArray(stockItems.type, ['ingredient', 'both']) // Filter removed to show all items
          )
        );

      // Convert costPerUnit from string to number
      const formattedList = list.map(item => ({
        ...item,
        costPerUnit: Number(item.costPerUnit || 0),
      }));

      return {
        status: 200,
        jsonBody: formattedList,
      };
    } catch (error) {
      context.error('[getIngredients] Error:', error);
      return {
        status: 500,
        jsonBody: { error: 'Failed to fetch ingredients' },
      };
    }
  }, ['waiter', 'captain', 'manager', 'admin']),
});
