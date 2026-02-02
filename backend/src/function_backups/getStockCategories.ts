/**
 * API: Get Stock Categories
 * Fetch all categories for inventory (Cigarettes, Vegetables, etc.)
 */

import { app } from '@azure/functions';
import { db, stockCategories } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { eq, and } from 'drizzle-orm';

app.http('getStockCategories', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: withAuth(async (request: AuthenticatedRequest, context) => {
        try {
            const outletId = getOutletId(request);
            const type = request.query.get('type'); // Optional: 'sellable', 'ingredient', 'both'

            let whereClause = and(
                eq(stockCategories.outletId, outletId),
                eq(stockCategories.isActive, true)
            );

            const cats = await db
                .select()
                .from(stockCategories)
                .where(whereClause)
                .orderBy(stockCategories.sortOrder);

            // Filter by type client-side if needed
            const filtered = type
                ? cats.filter(c => c.type === type || c.type === 'both')
                : cats;

            return {
                status: 200,
                jsonBody: filtered
            };
        } catch (error) {
            context.error('[getStockCategories] Error:', error);
            return { status: 500, jsonBody: { error: 'Failed to fetch categories' } };
        }
    }),
});
