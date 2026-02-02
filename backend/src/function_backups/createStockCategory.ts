/**
 * API: Create Stock Category
 * Add new inventory category (Cigarettes, Vegetables, etc.)
 */

import { app } from '@azure/functions';
import { db, stockCategories } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { z } from 'zod';

const CreateCategorySchema = z.object({
    name: z.string().min(1).max(100),
    type: z.enum(['sellable', 'ingredient', 'both']).default('sellable'),
    icon: z.string().max(50).optional(),
    hasNightPricing: z.boolean().default(false),
});

app.http('createStockCategory', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: withAuth(async (request: AuthenticatedRequest, context) => {
        if (!['manager', 'admin'].includes(request.user?.role || '')) {
            return { status: 403, jsonBody: { error: 'Unauthorized' } };
        }

        try {
            const body = await request.json();
            const validation = CreateCategorySchema.safeParse(body);

            if (!validation.success) {
                return { status: 400, jsonBody: { error: 'Invalid request', details: validation.error.flatten() } };
            }

            const outletId = getOutletId(request);
            const data = validation.data;

            const [newCategory] = await db
                .insert(stockCategories)
                .values({
                    outletId,
                    name: data.name,
                    type: data.type,
                    icon: data.icon,
                    hasNightPricing: data.hasNightPricing,
                })
                .returning();

            context.log(`[createStockCategory] Created: ${data.name}`);

            return {
                status: 201,
                jsonBody: { success: true, category: newCategory }
            };
        } catch (error) {
            context.error('[createStockCategory] Error:', error);
            return { status: 500, jsonBody: { error: 'Failed to create category' } };
        }
    }, ['manager', 'admin']),
});
