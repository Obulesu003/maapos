/**
 * API: Update Stock Item
 * Edit existing stock item details
 */

import { app } from '@azure/functions';
import { db, stockItems } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

const UpdateStockItemSchema = z.object({
    name: z.string().min(1).optional(),
    sku: z.string().optional(),
    sellPrice: z.number().positive().optional(),
    costPrice: z.number().min(0).optional(),
    minStock: z.number().int().min(0).optional(),
    nightSurchargePct: z.number().min(0).max(100).optional(),
    isActive: z.boolean().optional(),
});

app.http('updateStockItem', {
    methods: ['PUT'],
    authLevel: 'anonymous',
    route: 'updateStockItem/{id}',
    handler: withAuth(async (request: AuthenticatedRequest, context) => {
        const itemId = request.params.id;

        if (!['manager', 'admin'].includes(request.user?.role || '')) {
            return { status: 403, jsonBody: { error: 'Unauthorized' } };
        }

        try {
            const body = await request.json();
            const validation = UpdateStockItemSchema.safeParse(body);

            if (!validation.success) {
                return { status: 400, jsonBody: { error: 'Invalid request', details: validation.error.flatten() } };
            }

            const updates: any = { updatedAt: new Date() };
            const data = validation.data;

            if (data.name) updates.name = data.name;
            if (data.sku !== undefined) updates.sku = data.sku;
            if (data.sellPrice) updates.sellPrice = String(data.sellPrice);
            if (data.costPrice !== undefined) updates.costPrice = String(data.costPrice);
            if (data.minStock !== undefined) updates.minStock = data.minStock;
            if (data.nightSurchargePct !== undefined) updates.nightSurchargePct = String(data.nightSurchargePct);
            if (data.isActive !== undefined) updates.isActive = data.isActive;

            await db
                .update(stockItems)
                .set(updates)
                .where(eq(stockItems.id, itemId));

            context.log(`[updateStockItem] Updated ${itemId}`);

            return { status: 200, jsonBody: { success: true } };
        } catch (error) {
            context.error('[updateStockItem] Error:', error);
            return { status: 500, jsonBody: { error: 'Failed to update stock item' } };
        }
    }, ['manager', 'admin']),
});
