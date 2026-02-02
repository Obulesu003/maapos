/**
 * API: Restock Item
 * Add stock to an item or variant
 */

import { app } from '@azure/functions';
import { db, stockItems, stockVariants, inventoryTransactions } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';

const RestockSchema = z.object({
    stockItemId: z.string().uuid(),
    variantId: z.string().uuid().optional(),
    quantity: z.number().int().positive(),
    costPrice: z.number().min(0).optional(),
    notes: z.string().optional(),
});

app.http('restockItem', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: withAuth(async (request: AuthenticatedRequest, context) => {
        const outletId = getOutletId(request);

        // Only managers/admins can restock
        if (!['manager', 'admin'].includes(request.user?.role || '')) {
            return { status: 403, jsonBody: { error: 'Unauthorized' } };
        }

        try {
            const body = await request.json();
            const validation = RestockSchema.safeParse(body);

            if (!validation.success) {
                return {
                    status: 400,
                    jsonBody: { error: 'Invalid request', details: validation.error.flatten() },
                };
            }

            const { stockItemId, variantId, quantity, costPrice, notes } = validation.data;

            // Update stock
            if (variantId) {
                // Update variant stock
                await db
                    .update(stockVariants)
                    .set({
                        currentStock: sql`${stockVariants.currentStock} + ${quantity}`
                    })
                    .where(eq(stockVariants.id, variantId));
            } else {
                // Update main item stock
                await db
                    .update(stockItems)
                    .set({
                        currentStock: sql`${stockItems.currentStock} + ${quantity}`,
                        updatedAt: new Date(),
                    })
                    .where(eq(stockItems.id, stockItemId));
            }

            // Log the transaction
            await db.insert(inventoryTransactions).values({
                outletId,
                stockItemId,
                variantId,
                type: 'purchase',
                quantity,
                staffId: request.user?.sub,
                notes: notes || 'Restock',
                costAtTime: costPrice ? String(costPrice) : null,
            });

            context.log(`[restockItem] Added ${quantity} to ${stockItemId}`);

            return {
                status: 200,
                jsonBody: { success: true, addedQuantity: quantity },
            };
        } catch (error) {
            context.error('[restockItem] Error:', error);
            return {
                status: 500,
                jsonBody: { error: 'Failed to restock item' },
            };
        }
    }, ['manager', 'admin']),
});
