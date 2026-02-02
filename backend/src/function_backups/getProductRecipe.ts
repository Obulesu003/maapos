/**
 * API: Get Product Recipe
 * Fetch all ingredients linked to a product
 */

import { app } from '@azure/functions';
import { db, recipes, stockItems } from '../database/db';
import { withAuth, AuthenticatedRequest } from '../middleware/auth';
import { eq } from 'drizzle-orm';

app.http('getProductRecipe', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: withAuth(async (request: AuthenticatedRequest, context) => {
        try {
            const productId = request.query.get('productId');
            if (!productId) {
                return { status: 400, jsonBody: { error: 'productId required' } };
            }

            // Get recipe with ingredient details
            const recipeItems = await db
                .select({
                    recipeId: recipes.id,
                    ingredientId: recipes.ingredientId,
                    ingredientName: stockItems.name,
                    ingredientUnit: stockItems.unit,
                    quantity: recipes.quantity,
                })
                .from(recipes)
                .innerJoin(stockItems, eq(recipes.ingredientId, stockItems.id))
                .where(eq(recipes.productId, productId));

            return {
                status: 200,
                jsonBody: recipeItems
            };
        } catch (error) {
            context.error('[getProductRecipe] Error:', error);
            return { status: 500, jsonBody: { error: 'Failed to fetch recipe' } };
        }
    }),
});
