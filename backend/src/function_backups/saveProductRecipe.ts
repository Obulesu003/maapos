/**
 * API: Save Product Recipe
 * Link ingredients to a product (for auto-deduction)
 */

import { app } from '@azure/functions';
import { db, recipes } from '../database/db';
import { withAuth, AuthenticatedRequest } from '../middleware/auth';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

const SaveRecipeSchema = z.object({
    productId: z.string().uuid(),
    ingredients: z.array(z.object({
        ingredientId: z.string().uuid(),
        quantity: z.number().positive(),
    })),
});

app.http('saveProductRecipe', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: withAuth(async (request: AuthenticatedRequest, context) => {
        if (!['manager', 'admin'].includes(request.user?.role || '')) {
            return { status: 403, jsonBody: { error: 'Unauthorized' } };
        }

        try {
            const body = await request.json();
            const validation = SaveRecipeSchema.safeParse(body);

            if (!validation.success) {
                return { status: 400, jsonBody: { error: 'Invalid request', details: validation.error.flatten() } };
            }

            const { productId, ingredients: recipeIngredients } = validation.data;

            // Transaction: Delete old recipe, insert new
            await db.transaction(async (tx) => {
                // Delete existing recipe for this product
                await tx.delete(recipes).where(eq(recipes.productId, productId));

                // Insert new recipe items
                if (recipeIngredients.length > 0) {
                    await tx.insert(recipes).values(
                        recipeIngredients.map(ing => ({
                            productId,
                            ingredientId: ing.ingredientId,
                            quantity: ing.quantity.toString(),
                        }))
                    );
                }
            });

            context.log(`[saveProductRecipe] Updated recipe for product: ${productId}`);

            return {
                status: 200,
                jsonBody: { success: true, ingredientCount: recipeIngredients.length }
            };
        } catch (error) {
            context.error('[saveProductRecipe] Error:', error);
            return { status: 500, jsonBody: { error: 'Failed to save recipe' } };
        }
    }, ['manager', 'admin']),
});
