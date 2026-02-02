import { app } from '@azure/functions';
import { db, products } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { z } from 'zod';
import { eq, and } from 'drizzle-orm';

const UpdateProductSchema = z.object({
    name: z.string().min(1).optional(),
    price: z.number().min(0).optional(),
    categoryId: z.string().uuid().optional(),
    description: z.string().optional(),
    isVeg: z.boolean().optional(),
    kitchenStation: z.enum(['hot', 'cold', 'bar', 'prep']).optional(),
    imageUrl: z.string().optional(),
    isAvailable: z.boolean().optional(),
});

app.http('updateProduct', {
    methods: ['PUT'],
    authLevel: 'anonymous',
    route: 'updateProduct/{id}',
    handler: withAuth(async (request: AuthenticatedRequest, context) => {
        const outletId = getOutletId(request);
        const productId = request.params.id;

        if (!['manager', 'admin'].includes(request.user?.role || '')) {
            return { status: 403, jsonBody: { error: 'Unauthorized' } };
        }

        try {
            const body = await request.json();
            const validation = UpdateProductSchema.safeParse(body);

            if (!validation.success) {
                return {
                    status: 400,
                    jsonBody: { error: 'Invalid request', details: validation.error.flatten() },
                };
            }

            const data = validation.data;
            const updateData: any = { updatedAt: new Date() };

            if (data.name) updateData.name = data.name;
            if (data.price !== undefined) updateData.price = String(data.price);
            if (data.categoryId) updateData.categoryId = data.categoryId;
            if (data.description) updateData.description = data.description;
            if (data.isVeg !== undefined) updateData.isVeg = data.isVeg;
            if (data.kitchenStation) updateData.kitchenStation = data.kitchenStation;
            if (data.imageUrl) updateData.imageUrl = data.imageUrl;
            if (data.isAvailable !== undefined) updateData.isAvailable = data.isAvailable;

            const [updatedProduct] = await db
                .update(products)
                .set(updateData)
                .where(and(eq(products.id, productId), eq(products.outletId, outletId)))
                .returning();

            if (!updatedProduct) {
                return { status: 404, jsonBody: { error: 'Product not found' } };
            }

            return {
                status: 200,
                jsonBody: { success: true, product: updatedProduct },
            };
        } catch (error: any) {
            context.error('[updateProduct] Error:', error);
            return {
                status: 500,
                jsonBody: { error: 'Failed to update product', details: error.message },
            };
        }
    }, ['manager', 'admin']),
});
