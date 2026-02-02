import { app } from '@azure/functions';
import { db, categories } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { z } from 'zod';

const CreateCategorySchema = z.object({
    name: z.string().min(1),
    sortOrder: z.number().default(0),
});

app.http('createCategory', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: withAuth(async (request: AuthenticatedRequest, context) => {
        const outletId = getOutletId(request);

        if (!['manager', 'admin'].includes(request.user?.role || '')) {
            return { status: 403, jsonBody: { error: 'Unauthorized' } };
        }

        try {
            const body = await request.json();
            const validation = CreateCategorySchema.safeParse(body);

            if (!validation.success) {
                return {
                    status: 400,
                    jsonBody: { error: 'Invalid request', details: validation.error.flatten() },
                };
            }

            const data = validation.data;

            const [newCategory] = await db
                .insert(categories)
                .values({
                    outletId,
                    name: data.name,
                    sortOrder: data.sortOrder,
                })
                .returning();

            return {
                status: 201,
                jsonBody: { success: true, category: newCategory },
            };
        } catch (error: any) {
            context.error('[createCategory] Error:', error);
            return {
                status: 500,
                jsonBody: { error: 'Failed to create category', details: error.message },
            };
        }
    }, ['manager', 'admin']),
});
