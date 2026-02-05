/**
 * API: Get Stock Items
 * Fetch all stock items with their variants
 */

import { app } from '@azure/functions';
import { db, stockItems, stockVariants } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { eq } from 'drizzle-orm';

app.http('getStockItems', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: withAuth(async (request: AuthenticatedRequest, context) => {
        const outletId = getOutletId(request);

        try {
            // Get all stock items
            const items = await db
                .select()
                .from(stockItems)
                .where(outletId ? eq(stockItems.outletId, outletId) : undefined)
                .orderBy(stockItems.category, stockItems.name);

            // Get all variants
            const variants = await db
                .select()
                .from(stockVariants)
                .where(eq(stockVariants.isActive, true));

            // Compute stock status and attach variants
            const itemsWithVariants = items.map(item => {
                const itemVariants = variants.filter(v => v.stockItemId === item.id);
                const totalStock = itemVariants.length > 0
                    ? itemVariants.reduce((sum, v) => sum + Number(v.currentStock || 0), 0)
                    : Number(item.currentStock || 0);

                return {
                    ...item,
                    variants: itemVariants,
                    totalStock,
                    status: totalStock <= 0 ? 'critical' : totalStock <= Number(item.minStock || 5) ? 'low' : 'ok'
                };
            });

            return {
                status: 200,
                jsonBody: itemsWithVariants,
            };
        } catch (error) {
            context.error('[getStockItems] Error:', error);
            return {
                status: 500,
                jsonBody: { error: 'Failed to fetch stock items' },
            };
        }
    }, ['waiter', 'captain', 'manager', 'admin']),
});
