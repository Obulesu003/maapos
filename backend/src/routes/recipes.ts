import { Router, Response } from 'express';
import { db, recipes, stockItems } from '../database/db';
import { eq } from 'drizzle-orm';
import { authenticate, AuthenticatedRequest } from '../middleware/expressAuth';
import { z } from 'zod';

const router = Router();

// Validation Schema
const SaveRecipeSchema = z.object({
    productId: z.string().uuid(),
    ingredients: z.array(z.object({
        ingredientId: z.string().uuid(),
        quantity: z.number().positive(),
    })),
});

// Get Recipe for a Product
router.get('/getProductRecipe/:productId', authenticate(['waiter', 'captain', 'manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const { productId } = req.params;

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
            .where(eq(recipes.productId, productId as string));

        res.json(recipeItems);
    } catch (error) {
        console.error('[getProductRecipe] Error:', error);
        res.status(500).json({ error: 'Failed to fetch recipe' });
    }
});

// Save (Update) Product Recipe
router.post('/saveProductRecipe', authenticate(['manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const validation = SaveRecipeSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({ error: 'Invalid request', details: validation.error.flatten() });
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
                        quantity: String(ing.quantity),
                    }))
                );
            }
        });

        res.json({ success: true, message: 'Recipe updated', count: recipeIngredients.length });
    } catch (error: any) {
        console.error('[saveProductRecipe] Error:', error);
        res.status(500).json({ error: 'Failed to save recipe', details: error.message });
    }
});

export default router;
