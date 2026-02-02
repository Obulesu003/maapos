/**
 * API: Get All Categories
 * SECURITY: Public or Authenticated
 */

import { app } from '@azure/functions';
import { db, categories } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { eq } from 'drizzle-orm';

const getCategoriesHandler = withAuth(async (request: AuthenticatedRequest, context) => {
    const outletId = getOutletId(request);

    try {
        const categoryList = await db
            .select({
                id: categories.id,
                name: categories.name,
                sortOrder: categories.sortOrder,
            })
            .from(categories)
            .where(outletId ? eq(categories.outletId, outletId) : undefined)
            .orderBy(categories.sortOrder);

        return {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
            jsonBody: categoryList,
        };
    } catch (error) {
        context.error('[getCategories] Error:', error);
        return {
            status: 500,
            jsonBody: { error: 'Failed to fetch categories' },
        };
    }
}, ['waiter', 'captain', 'manager', 'admin']);

app.http('getCategories', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: getCategoriesHandler,
});
