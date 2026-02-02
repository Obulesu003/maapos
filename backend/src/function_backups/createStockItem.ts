/**
 * API: Create Stock Item
 * Add new stock item with optional variants
 */

import { app } from '@azure/functions';
import { db, stockItems, stockVariants, stockCategories } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { z } from 'zod';
import { eq } from 'drizzle-orm';

const VariantSchema = z.object({
    name: z.string().min(1),
    quantityInPack: z.number().int().positive().default(1),
    sellPrice: z.number().positive().optional(),
    priceMultiplier: z.number().positive().default(1),
    currentStock: z.number().int().min(0).default(0),
    sku: z.string().optional(),
});

const CreateStockItemSchema = z.object({
    category: z.string().min(1),
    name: z.string().min(1),
    sku: z.string().optional(),
    description: z.string().optional(),
    unit: z.string().default('pc'),
    currentStock: z.number().int().min(0).default(0),
    minStock: z.number().int().min(0).default(5),
    costPrice: z.number().min(0).default(0),
    sellPrice: z.number().min(0).default(0),
    // Fields effectively ignored for DB write but kept for validation
    nightSurchargeRs: z.number().min(0).default(0),
    hasNightPricing: z.boolean().default(false),
    type: z.enum(['sellable', 'ingredient', 'both']).default('sellable'),
    imageUrl: z.string().url().optional(),
    variants: z.array(VariantSchema).optional(),
});

app.http('createStockItem', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: withAuth(async (request: AuthenticatedRequest, context) => {
        const outletId = getOutletId(request);

        // Only managers/admins can create stock items
        if (!['manager', 'admin'].includes(request.user?.role || '')) {
            return { status: 403, jsonBody: { error: 'Unauthorized' } };
        }

        try {
            const body = await request.json();
            const validation = CreateStockItemSchema.safeParse(body);

            if (!validation.success) {
                return {
                    status: 400,
                    jsonBody: { error: 'Invalid request', details: validation.error.flatten() },
                };
            }

            const data = validation.data;

            // Resolve Category ID (Fix for missing FK)
            let categoryId = null;
            if (data.category) {
                try {
                    context.log(`[createStockItem] Looking up category: ${data.category}`);
                    const [cat] = await db
                        .select()
                        .from(stockCategories)
                        .where(eq(stockCategories.name, data.category))
                        .limit(1);

                    if (cat) categoryId = cat.id;
                } catch (lookupError: any) {
                    context.error('[createStockItem] Category Lookup Failed:', lookupError);
                    return {
                        status: 200, // Return 200 to enable UI error details
                        jsonBody: {
                            error: 'Category Lookup Failed',
                            details: lookupError.message || String(lookupError),
                            stack: lookupError.stack
                        }
                    };
                }
            }

            // Insert the stock item
            const [newItem] = await db
                .insert(stockItems)
                .values({
                    outletId,
                    categoryId, // Added resolved ID
                    category: data.category,
                    name: data.name,
                    sku: data.sku,
                    description: data.description,
                    unit: data.unit,
                    currentStock: data.currentStock,
                    minStock: data.minStock,
                    costPrice: String(data.costPrice),
                    sellPrice: String(data.sellPrice),
                    // nightSurchargeRs: String(data.nightSurchargeRs), // Excluded: DB column missing
                    // hasNightPricing: data.hasNightPricing, // Excluded: DB column missing
                    // type: data.type, // Excluded: DB column missing
                    imageUrl: data.imageUrl,
                })
                .returning();

            // Insert variants if provided
            let createdVariants: any[] = [];
            if (data.variants && data.variants.length > 0) {
                createdVariants = await db
                    .insert(stockVariants)
                    .values(data.variants.map((v) => ({
                        stockItemId: newItem.id,
                        name: v.name,
                        quantityInPack: v.quantityInPack,
                        sellPrice: v.sellPrice ? String(v.sellPrice) : null,
                        priceMultiplier: String(v.priceMultiplier),
                        currentStock: v.currentStock,
                        sku: v.sku,
                    })))
                    .returning();
            }

            context.log(`[createStockItem] Created ${newItem.name} with ${createdVariants.length} variants`);

            return {
                status: 201,
                jsonBody: {
                    success: true,
                    item: newItem,
                    variants: createdVariants,
                },
            };
        } catch (error: any) {
            context.error('[createStockItem] Error:', error);
            return {
                status: 500,
                jsonBody: {
                    error: 'Failed to create stock item',
                    details: error.message || String(error),
                    stack: error.stack
                },
            };
        }
    }, ['manager', 'admin']),
});
