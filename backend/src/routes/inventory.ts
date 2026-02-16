import { Router, Request, Response } from 'express';
import { db, stockCategories, stockItems, stockVariants, inventoryTransactions, staff } from '../database/db';
import { eq, and, sql, gte, lte, desc, count, inArray } from 'drizzle-orm';
import { authenticate, AuthenticatedRequest } from '../middleware/expressAuth';
import { z } from 'zod';

const router = Router();

/**
 * GET /getStockCategories
 */
router.get('/getStockCategories', authenticate(), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.user?.outletId;
        const type = req.query.type as string;

        let whereClause = and(
            eq(stockCategories.outletId, outletId!),
            eq(stockCategories.isActive, true)
        );

        const cats = await db
            .select()
            .from(stockCategories)
            .where(whereClause)
            .orderBy(stockCategories.sortOrder);

        const filtered = type
            ? cats.filter(c => c.type === type || c.type === 'both')
            : cats;

        res.json(filtered);
    } catch (error) {
        console.error('[Inventory] Fetch Categories Error:', error);
        res.status(500).json({ error: 'Failed to fetch categories' });
    }
});

/**
 * POST /createStockCategory
 */
router.post('/createStockCategory', authenticate(['manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.user?.outletId;
        const { name, type, hasNightPricing } = req.body;

        if (!name) {
            return res.status(400).json({ error: 'Category name is required' });
        }

        const [newCategory] = await db
            .insert(stockCategories)
            .values({
                outletId: outletId!,
                name,
                type: type || 'sellable',
                hasNightPricing: hasNightPricing || false,
                sortOrder: 0,
                isActive: true
            })
            .returning();

        res.status(201).json({ success: true, category: newCategory });

    } catch (error: any) {
        console.error('[Inventory] Create Category Error:', error);
        res.status(500).json({ error: 'Failed to create category' });
    }
});

/**
 * GET /getStockItems (paginated)
 */
router.get('/getStockItems', authenticate(), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.user?.outletId;
        console.log(`[Inventory] getStockItems called by User: ${req.user?.sub}, Outlet: ${outletId}`);

        const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 50, 1), 200);
        const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);

        const whereClause = and(
            eq(stockItems.outletId, outletId!),
            eq(stockItems.isActive, true)
        );

        // Get total count
        const [{ total }] = await db.select({ total: count() }).from(stockItems).where(whereClause);

        // Get paginated ACTIVE stock items for this outlet
        const items = await db
            .select()
            .from(stockItems)
            .where(whereClause)
            .orderBy(stockItems.category, stockItems.name)
            .limit(limit)
            .offset(offset);

        // Batch-fetch only variants for the fetched items
        let variants: any[] = [];
        if (items.length > 0) {
            const itemIds = items.map(i => i.id);
            variants = await db
                .select()
                .from(stockVariants)
                .where(and(
                    eq(stockVariants.isActive, true),
                    inArray(stockVariants.stockItemId, itemIds)
                ));
        }

        // Compute stock status and attach variants
        const itemsWithVariants = items.map(item => {
            const itemVariants = variants.filter(v => v.stockItemId === item.id);
            const totalStock = itemVariants.length > 0
                ? itemVariants.reduce((sum, v) => sum + Number(v.currentStock || 0), 0)
                : Number(item.currentStock || 0);

            return {
                ...item,
                variants: itemVariants,
                totalStock,
                nightSurchargePct: Number(item.nightSurchargeRs) || 0, // Map nightSurchargeRs to nightSurchargePct for frontend
                status: totalStock <= 0 ? 'critical' : totalStock <= Number(item.minStock || 5) ? 'low' : 'ok'
            };
        });

        res.json({ data: itemsWithVariants, total: Number(total) });
    } catch (error) {
        console.error('[Inventory] Get Items Error:', error);
        res.status(500).json({ error: 'Failed to fetch stock items' });
    }
});

/**
 * GET /getIngredients
 */
router.get('/getIngredients', authenticate(), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.user?.outletId;

        // Fetch all active stock items (for ingredients list)
        const list = await db
            .select({
                id: stockItems.id,
                name: stockItems.name,
                category: stockItems.category,
                unit: stockItems.unit,
                currentStock: stockItems.currentStock,
                minStock: stockItems.minStock,
                costPerUnit: stockItems.costPrice,
            })
            .from(stockItems)
            .where(
                and(
                    eq(stockItems.outletId, outletId!),
                    eq(stockItems.isActive, true)
                )
            )
            .orderBy(stockItems.createdAt);

        // Convert costPerUnit from string to number
        const formattedList = list.map(item => ({
            ...item,
            costPerUnit: Number(item.costPerUnit || 0),
        }));

        res.json(formattedList);
    } catch (error) {
        console.error('[Inventory] Get Ingredients Error:', error);
        res.status(500).json({ error: 'Failed to fetch ingredients' });
    }
});

// Validation Schemas
const VariantSchema = z.object({
    name: z.string().min(1),
    quantityInPack: z.number().int().positive().optional(),
    piecesPerPack: z.number().int().positive().optional(),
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
    pricePerPiece: z.number().min(0).optional(),
    piecesPerPack: z.number().int().min(1).default(1),
    nightSurchargeRs: z.number().min(0).default(0),
    hasNightPricing: z.boolean().default(false),
    type: z.enum(['sellable', 'ingredient', 'both']).default('sellable'),
    imageUrl: z.string().url().optional(),
    variants: z.array(VariantSchema).optional(),
});

/**
 * POST /createStockItem
 */
router.post('/createStockItem', authenticate(['manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.user?.outletId;
        const validation = CreateStockItemSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({ error: 'Invalid request', details: validation.error.flatten() });
        }

        const data = validation.data;

        // Resolve Category ID (with error handling wrapper from debugging session)
        let categoryId = null;
        if (data.category) {
            try {
                const [cat] = await db
                    .select()
                    .from(stockCategories)
                    .where(eq(stockCategories.name, data.category))
                    .limit(1);

                if (cat) categoryId = cat.id;
            } catch (error: any) {
                console.error('[createStockItem] Category Lookup Failed:', error);
                return res.status(200).json({
                    error: 'Category Lookup Failed',
                    details: error.message || String(error),
                    stack: error.stack
                });
            }
        }

        // Check for duplicate (same name + category + outlet)
        const existing = await db
            .select()
            .from(stockItems)
            .where(
                and(
                    eq(stockItems.outletId, outletId!),
                    eq(stockItems.name, data.name),
                    eq(stockItems.category, data.category),
                    eq(stockItems.isActive, true)
                )
            )
            .limit(1);

        if (existing.length > 0) {
            return res.status(400).json({ error: `Item "${data.name}" already exists in ${data.category}` });
        }

        // Insert Item
        const [newItem] = await db
            .insert(stockItems)
            .values({
                outletId: outletId!,
                categoryId,
                category: data.category,
                name: data.name,
                sku: data.sku,
                description: data.description,
                unit: data.unit,
                piecesPerPack: data.piecesPerPack,
                currentStock: String(data.currentStock || 0),
                minStock: Number(data.minStock || 5),
                costPrice: String(data.costPrice),
                sellPrice: String(data.sellPrice),
                pricePerPiece: data.pricePerPiece ? String(data.pricePerPiece) : null,
                nightSurchargeRs: String(data.nightSurchargeRs || 0),
                imageUrl: data.imageUrl,
            } as any)
            .returning();

        // Insert Variants
        let createdVariants: any[] = [];
        if (data.variants && data.variants.length > 0) {
            createdVariants = await db
                .insert(stockVariants)
                .values(data.variants.map((v: any) => ({
                    stockItemId: newItem.id,
                    name: v.name,
                    quantityInPack: v.piecesPerPack || v.quantityInPack || 1,
                    sellPrice: v.sellPrice ? String(v.sellPrice) : null,
                    priceMultiplier: String(v.priceMultiplier || 1),
                    currentStock: String(v.currentStock || 0),
                    sku: v.sku,
                })) as any)
                .returning();
        }

        res.status(201).json({
            success: true,
            item: newItem,
            variants: createdVariants,
        });

    } catch (error: any) {
        console.error('[Inventory] Create Item Error:', error);
        res.status(500).json({
            error: 'Failed to create stock item',
            details: error.message || String(error),
            stack: error.stack
        });
    }
});

/**
 * POST /restockItem
 */
router.post('/restockItem', authenticate(['manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.user?.outletId;
        const { stockItemId, variantId, quantity, costPrice, notes } = req.body;

        if (!stockItemId || !quantity || quantity <= 0) {
            return res.status(400).json({ error: 'stockItemId and positive quantity required' });
        }

        // Use sql for increment (imported at top)

        if (variantId) {
            // Update variant stock
            await db.execute(
                sql`UPDATE stock_variants SET current_stock = current_stock + ${quantity} WHERE id = ${variantId}`
            );
        } else {
            // Update main item stock
            await db.execute(
                sql`UPDATE stock_items SET current_stock = current_stock + ${quantity}, updated_at = NOW() WHERE id = ${stockItemId}`
            );
        }

        // Log the transaction (inventoryTransactions imported at top)

        // Log the transaction
        await db.insert(inventoryTransactions).values({
            outletId: outletId!,
            stockItemId,
            variantId,
            type: 'purchase',
            quantity,
            staffId: req.user?.sub,
            notes: notes || 'Restock',
            costAtTime: costPrice ? String(costPrice) : null,
        });

        res.json({ success: true, addedQuantity: quantity });

    } catch (error: any) {
        console.error('[Inventory] Restock Error:', error);
        res.status(500).json({ error: 'Failed to restock item' });
    }
});

/**
 * PUT /updateStockItem/:id
 */
router.put('/updateStockItem/:id', authenticate(['manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const itemId = req.params.id as string;
        const {
            name, sku, sellPrice, costPrice, minStock,
            nightSurchargePct, isActive, pricePerPiece,
            piecesPerPack, variants
        } = req.body;

        const updates: any = { updatedAt: new Date() };

        if (name) updates.name = name;
        if (sku !== undefined) updates.sku = sku;
        if (sellPrice !== undefined) updates.sellPrice = String(sellPrice);
        if (costPrice !== undefined) updates.costPrice = String(costPrice);
        if (minStock !== undefined) updates.minStock = minStock;
        if (nightSurchargePct !== undefined) updates.nightSurchargeRs = String(nightSurchargePct);
        if (isActive !== undefined) updates.isActive = isActive;
        if (pricePerPiece !== undefined) updates.pricePerPiece = pricePerPiece ? String(pricePerPiece) : null;
        if (piecesPerPack !== undefined) updates.piecesPerPack = piecesPerPack;

        await db.transaction(async (tx) => {
            // 1. Update main item
            await tx
                .update(stockItems)
                .set(updates)
                .where(eq(stockItems.id, itemId));

            // 2. Handle variants if provided
            if (variants && Array.isArray(variants)) {
                // For simplicity, we'll mark old variants as inactive or delete and recreate
                // Best practice: soft delete or match by name
                await tx
                    .update(stockVariants)
                    .set({ isActive: false })
                    .where(eq(stockVariants.stockItemId, itemId));

                if (variants.length > 0) {
                    await tx
                        .insert(stockVariants)
                        .values(variants.map((v: any) => ({
                            stockItemId: itemId,
                            name: v.name,
                            quantityInPack: v.piecesPerPack || v.quantityInPack || 1,
                            sellPrice: v.sellPrice ? String(v.sellPrice) : null,
                            priceMultiplier: String(v.priceMultiplier || 1),
                            currentStock: v.currentStock || 0,
                            sku: v.sku,
                        })));
                }
            }
        });

        res.json({ success: true });

    } catch (error: any) {
        console.error('[Inventory] Update Error:', error);
        res.status(500).json({ error: 'Failed to update stock item' });
    }
});

/**
 * DELETE /deleteStockItem/:id
 */
router.delete('/deleteStockItem/:id', authenticate(['manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const itemId = req.params.id as string;

        // Soft delete - set isActive to false
        await db
            .update(stockItems)
            .set({ isActive: false, updatedAt: new Date() })
            .where(eq(stockItems.id, itemId));

        res.json({ success: true });

    } catch (error: any) {
        console.error('[Inventory] Delete Error:', error);
        res.status(500).json({ error: 'Failed to delete stock item' });
    }
});

/**
 * GET /getInventoryReport
 */
router.get('/getInventoryReport', authenticate(['manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.user?.outletId;
        const dateParam = req.query.date as string;

        // Default to today
        const reportDate = dateParam ? new Date(dateParam) : new Date();
        const startOfDay = new Date(reportDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(reportDate);
        endOfDay.setHours(23, 59, 59, 999);

        // gte and lte are imported at top

        // Get all stock items
        const items = await db
            .select()
            .from(stockItems)
            .where(eq(stockItems.outletId, outletId!));

        // Get transactions for the day
        const transactions = await db
            .select()
            .from(inventoryTransactions)
            .where(
                and(
                    eq(inventoryTransactions.outletId, outletId!),
                    gte(inventoryTransactions.createdAt, startOfDay),
                    lte(inventoryTransactions.createdAt, endOfDay)
                )
            );

        // Calculate summary
        const sales = transactions.filter(t => t.type === 'sale');
        const purchases = transactions.filter(t => t.type === 'purchase');
        const wastage = transactions.filter(t => t.type === 'wastage');

        const totalSold = sales.reduce((sum, t) => sum + Math.abs(Number(t.quantity)), 0);
        const totalPurchased = purchases.reduce((sum, t) => sum + Number(t.quantity), 0);
        const totalWasted = wastage.reduce((sum, t) => sum + Math.abs(Number(t.quantity)), 0);

        // Get low stock items
        const lowStockItems = items.filter(i =>
            Number(i.currentStock || 0) <= Number(i.minStock || 5)
        );

        // Group by category
        const byCategory = items.reduce((acc, item) => {
            const cat = item.category || 'Other';
            if (!acc[cat]) acc[cat] = { count: 0, totalStock: 0 };
            acc[cat].count++;
            acc[cat].totalStock += Number(item.currentStock || 0);
            return acc;
        }, {} as Record<string, { count: number; totalStock: number }>);

        res.json({
            date: reportDate.toISOString().split('T')[0],
            summary: {
                totalItems: items.length,
                totalSold,
                totalPurchased,
                totalWasted,
                lowStockCount: lowStockItems.length,
            },
            byCategory,
            lowStockItems: lowStockItems.map(i => ({
                id: i.id,
                name: i.name,
                category: i.category,
                currentStock: i.currentStock,
                minStock: i.minStock,
            })),
            transactions: transactions.map(t => ({
                id: t.id,
                type: t.type,
                quantity: t.quantity,
                notes: t.notes,
                createdAt: t.createdAt,
            })),
        });

    } catch (error: any) {
        console.error('[Inventory] Report Error:', error);
        res.status(500).json({ error: 'Failed to generate report' });
    }
});

/**
 * POST /logWastage
 */
router.post('/logWastage', authenticate(['manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const { stockItemId, quantity, reason } = req.body;
        const outletId = req.user?.outletId!;
        const staffId = req.user?.sub!;

        await db.transaction(async (tx) => {
            // 1. Decrement Stock
            await tx.execute(
                sql`UPDATE stock_items SET current_stock = current_stock - ${quantity} WHERE id = ${stockItemId}`
            );

            // 2. Log Transaction
            await tx.insert(inventoryTransactions).values({
                outletId,
                stockItemId,
                type: 'wastage',
                quantity: -quantity, // Negative for wastage
                staffId,
                notes: reason,
                createdAt: new Date()
            });
        });

        res.json({ success: true });
    } catch (error) {
        console.error('Log Wastage Error:', error);
        res.status(500).json({ error: 'Failed to log wastage' });
    }
});

/**
 * GET /getWastageLog
 */
router.get('/getWastageLog', authenticate(['manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.user?.outletId!;
        const { from, to } = req.query;

        console.log(`[Inventory] getWastageLog called by User: ${req.user?.sub}`);

        const conditions = [
            eq(inventoryTransactions.outletId, outletId),
            eq(inventoryTransactions.type, 'wastage')
        ];

        if (from && to) {
            conditions.push(and(
                gte(inventoryTransactions.createdAt, new Date(from as string)),
                lte(inventoryTransactions.createdAt, new Date(to as string))
            )!);
        }

        const logs = await db
            .select({
                id: inventoryTransactions.id,
                stockItemId: inventoryTransactions.stockItemId,
                itemName: stockItems.name,
                quantity: inventoryTransactions.quantity,
                reason: inventoryTransactions.notes,
                staffName: staff.name,
                createdAt: inventoryTransactions.createdAt
            })
            .from(inventoryTransactions)
            .leftJoin(stockItems, eq(inventoryTransactions.stockItemId, stockItems.id))
            .leftJoin(staff, eq(inventoryTransactions.staffId, staff.id))
            .where(and(...conditions))
            .orderBy(desc(inventoryTransactions.createdAt));

        res.json(logs);

    } catch (error) {
        console.error('Get Wastage Log Error:', error);
        res.status(500).json({ error: 'Failed to fetch wastage logs' });
    }
});

export default router;
