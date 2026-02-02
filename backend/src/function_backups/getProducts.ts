/**
 * API: Get All Products
 * SECURITY: Protected with auth middleware
 */

import { app } from '@azure/functions';
import { db, products } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { eq } from 'drizzle-orm';

const getProductsHandler = withAuth(async (request: AuthenticatedRequest, context) => {
    const outletId = getOutletId(request);

    try {
      // Type-safe query with Drizzle
      const productList = await db
        .select({
          id: products.id,
          name: products.name,
          price: products.price,
          categoryId: products.categoryId,
          isVeg: products.isVeg,
          isAvailable: products.isAvailable,
          kitchenStation: products.kitchenStation,
          imageUrl: products.imageUrl,
        })
        .from(products)
        .where(outletId ? eq(products.outletId, outletId) : undefined)
        .orderBy(products.sortOrder);

      return {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
        jsonBody: productList,
      };
    } catch (error) {
      context.error('[getProducts] Error:', error);
      return {
        status: 500,
        jsonBody: { error: 'Failed to fetch products' },
      };
    }
}, ['waiter', 'captain', 'manager', 'admin']);

app.http('getProducts', {
  methods: ['GET'],
  authLevel: 'anonymous', // Auth handled by middleware
  handler: getProductsHandler,
});

export { getProductsHandler };
