import { app } from '@azure/functions';
import { db, products, categories } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { z } from 'zod';
import { eq } from 'drizzle-orm';

const CreateProductSchema = z.object({
    name: z.string().min(1),
    price: z.number().min(0),
    categoryId: z.string().uuid(),
    description: z.string().optional(),
    isVeg: z.boolean().default(false),
    kitchenStation: z.enum(['hot', 'cold', 'bar', 'prep']).default('hot'),
    imageUrl: z.string().optional(),
    isAvailable: z.boolean().default(true),
});

app.http('createProduct', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: withAuth(async (request: AuthenticatedRequest, context) => {
        const outletId = getOutletId(request);

        if (!['manager', 'admin'].includes(request.user?.role || '')) {
            return { status: 403, jsonBody: { error: 'Unauthorized' } };
        }

        try {
            const body = await request.json();
            const validation = CreateProductSchema.safeParse(body);

            if (!validation.success) {
                return {
                    status: 400,
                    jsonBody: { error: 'Invalid request', details: validation.error.flatten() },
                };
            }

            const data = validation.data;

            // Verify Category Exists
            const [params] = await db
                .select()
                .from(categories)
                .where(eq(categories.id, data.categoryId))
                .limit(1);

            if (!params) {
                return { status: 400, jsonBody: { error: 'Invalid Category ID' } };
            }

            const [newProduct] = await db
                .insert(products)
                .values({
                    outletId,
                    name: data.name,
                    price: String(data.price),
                    categoryId: data.categoryId,
                    description: data.description,
                    isVeg: data.isVeg,
                    kitchenStation: data.kitchenStation,
                    imageUrl: data.imageUrl,
                    isAvailable: data.isAvailable,
                })
                .returning();

            return {
                status: 201,
                jsonBody: { success: true, product: newProduct },
            };
        } catch (error: any) {
            context.error('[createProduct] Error:', error);
            return {
                status: 500,
                jsonBody: { error: 'Failed to create product', details: error.message },
            };
        }
    }, ['manager', 'admin']),
});
