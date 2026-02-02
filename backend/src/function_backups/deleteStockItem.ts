/**
 * API: Delete Stock Item
 * Soft-delete a stock item
 */

import { app } from '@azure/functions';
import { db, stockItems } from '../database/db';
import { withAuth, AuthenticatedRequest } from '../middleware/auth';
import { eq } from 'drizzle-orm';

app.http('deleteStockItem', {
    methods: ['DELETE'],
    authLevel: 'anonymous',
    route: 'deleteStockItem/{id}',
    handler: withAuth(async (request: AuthenticatedRequest, context) => {
        const itemId = request.params.id;

        if (!['manager', 'admin'].includes(request.user?.role || '')) {
            return { status: 403, jsonBody: { error: 'Unauthorized' } };
        }

        try {
            // Soft delete - set isActive to false
            await db
                .update(stockItems)
                .set({ isActive: false, updatedAt: new Date() })
                .where(eq(stockItems.id, itemId));

            context.log(`[deleteStockItem] Deleted ${itemId}`);

            return { status: 200, jsonBody: { success: true } };
        } catch (error) {
            context.error('[deleteStockItem] Error:', error);
            return { status: 500, jsonBody: { error: 'Failed to delete stock item' } };
        }
    }, ['manager', 'admin']),
});
