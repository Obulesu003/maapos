import { Router, Response } from 'express';
import { db, orders, orderItems, recipes, stockItems, inventoryTransactions, stockVariants, productStations, kitchenStations, tables } from '../database/db';
import { eq, sql, inArray, desc } from 'drizzle-orm';
import { authenticate, AuthenticatedRequest } from '../middleware/expressAuth';
import { CreateOrderSchema } from '../middleware/validation';
import { logAudit } from '../middleware/audit';
import { emitKdsEvent, KDS_EVENTS } from '../services/socketio';

const router = Router();

// --- CREATE ORDER ---
router.post('/createOrder', authenticate(['waiter', 'captain', 'manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const body = req.body;
        const validation = CreateOrderSchema.safeParse(body);

        if (!validation.success) {
            console.error('[createOrder] Validation Error:', JSON.stringify(validation.error.flatten(), null, 2)); // Added Log
            console.error('[createOrder] Received Body:', JSON.stringify(body, null, 2)); // Added Log
            return res.status(400).json({
                error: 'Validation failed',
                details: validation.error.flatten()
            });
        }

        const orderData = validation.data;
        const outletId = req.user?.outletId;

        // 2A. Check if it's night time (12AM - 6AM) for surcharge
        const now = new Date();
        const hour = now.getHours();
        const isNightTime = hour >= 0 && hour < 6; // 12AM to 6AM

        // 2B. Apply night surcharge to stock items if applicable
        if (isNightTime) {
            for (const item of orderData.items) {
                // Check if any modifier is a stock item with night pricing
                if (item.modifiers) {
                    for (const mod of item.modifiers) {
                        if (mod.type === 'stockItem' && mod.stockItemId) {
                            // Fetch stock item to get night surcharge
                            const [stockItem] = await db
                                .select({
                                    hasNightPricing: stockItems.hasNightPricing,
                                    nightSurchargeRs: stockItems.nightSurchargeRs,
                                })
                                .from(stockItems)
                                .where(eq(stockItems.id, mod.stockItemId))
                                .limit(1);

                            if (stockItem?.hasNightPricing && stockItem.nightSurchargeRs) {
                                const surcharge = Number(stockItem.nightSurchargeRs);
                                mod.price = (mod.price || 0) + surcharge; // Add surcharge to price
                            }
                        }
                    }
                }
            }
        }

        // 2. Calculate totals
        let subtotal = 0;
        for (const item of orderData.items) {
            subtotal += item.unitPrice * item.quantity;
        }
        const taxAmount = subtotal * 0.05; // 5% GST
        const totalAmount = subtotal + taxAmount;

        // 3. OPTIMIZATION: Batch fetch all recipes for all products in ONE query
        const productIds = orderData.items.map(item => item.productId);
        // Only fetch recipes if there are products
        let recipesByProduct = new Map<string, any[]>();

        if (productIds.length > 0) {
            const allRecipes = await db
                .select({
                    productId: recipes.productId,
                    ingredientId: recipes.ingredientId,
                    quantity: recipes.quantity,
                })
                .from(recipes)
                .where(inArray(recipes.productId, productIds));

            // Group recipes by product
            for (const recipe of allRecipes) {
                if (!recipe.productId || !recipe.ingredientId) continue;
                const existing = recipesByProduct.get(recipe.productId) || [];
                existing.push(recipe);
                recipesByProduct.set(recipe.productId, existing);
            }
        }

        // 3B. Look up station assignments for all products
        const stationsByProduct = new Map<string, { stationId: string; stationName: string }>();
        if (productIds.length > 0) {
            const stationMappings = await db
                .select({
                    productId: productStations.productId,
                    stationId: productStations.stationId,
                    stationName: kitchenStations.name,
                })
                .from(productStations)
                .innerJoin(kitchenStations, eq(productStations.stationId, kitchenStations.id))
                .where(inArray(productStations.productId, productIds));

            for (const mapping of stationMappings) {
                // Use first station assignment per product
                if (!stationsByProduct.has(mapping.productId)) {
                    stationsByProduct.set(mapping.productId, {
                        stationId: mapping.stationId,
                        stationName: mapping.stationName,
                    });
                }
            }
        }

        // 4. Insert Order (Transaction)
        const result = await db.transaction(async (tx) => {
            // Insert order
            const [newOrder] = await tx.insert(orders).values({
                outletId: outletId!,
                tableId: orderData.tableId,
                customerId: orderData.customerId,
                staffId: orderData.staffId,
                orderType: orderData.orderType,
                subtotal: subtotal.toString(),
                taxAmount: taxAmount.toString(),
                totalAmount: totalAmount.toString(),
                notes: orderData.notes,
            }).returning({ id: orders.id, orderNumber: orders.orderNumber });

            // Batch insert all items (with stationId from product_stations lookup)
            let insertedItems: any[] = [];
            if (orderData.items.length > 0) {
                const itemsToInsert = orderData.items.map(item => {
                    const stationInfo = stationsByProduct.get(item.productId);
                    return {
                        orderId: newOrder.id,
                        productId: item.productId,
                        productName: item.productName,
                        quantity: item.quantity,
                        unitPrice: item.unitPrice.toString(),
                        totalPrice: (item.unitPrice * item.quantity).toString(),
                        modifiers: item.modifiers || [],
                        notes: item.notes,
                        stationId: stationInfo?.stationId || null,
                    };
                });

                insertedItems = await tx.insert(orderItems).values(itemsToInsert as any).returning();
            }

            // OPTIMIZATION: Batch update inventory
            const ingredientUpdates = new Map<string, number>();

            for (const item of orderData.items) {
                const productRecipes = recipesByProduct.get(item.productId) || [];
                for (const recipe of productRecipes) {
                    if (!recipe.ingredientId) continue;
                    const currentDeduction = ingredientUpdates.get(recipe.ingredientId) || 0;
                    ingredientUpdates.set(
                        recipe.ingredientId,
                        currentDeduction + (Number(recipe.quantity) * item.quantity)
                    );
                }
            }

            // Execute all ingredient deductions
            for (const [ingredientId, totalDeduction] of ingredientUpdates) {
                await tx
                    .update(stockItems)
                    .set({
                        currentStock: sql`${stockItems.currentStock} - ${totalDeduction}`,
                        updatedAt: new Date(),
                    })
                    .where(eq(stockItems.id, ingredientId));
            }

            // STOCK ITEMS: Deduct from stockItems/variants
            for (const item of orderData.items) {
                // Fetch product-stock linkage via recipe
                const [productStockInfo] = await tx
                    .select({
                        stockItemId: recipes.ingredientId,
                        piecesPerPack: stockItems.piecesPerPack,
                    })
                    .from(recipes)
                    .innerJoin(stockItems, eq(recipes.ingredientId, stockItems.id))
                    .where(eq(recipes.productId, item.productId))
                    .limit(1);

                if (productStockInfo) {
                    const deductionMultiplier = item.saleUnit === 'piece' ? 1 : (Number(productStockInfo.piecesPerPack) || 1);
                    const totalPieces = item.quantity * deductionMultiplier;

                    await tx
                        .update(stockItems)
                        .set({
                            currentStock: sql`${stockItems.currentStock} - ${totalPieces}`,
                            updatedAt: new Date(),
                        })
                        .where(eq(stockItems.id, productStockInfo.stockItemId || ''));

                    // Log the transaction
                    await tx.insert(inventoryTransactions).values({
                        outletId: outletId!,
                        stockItemId: productStockInfo.stockItemId,
                        type: 'sale',
                        quantity: -totalPieces,
                        orderId: newOrder.id,
                        staffId: orderData.staffId,
                        notes: `Order #${newOrder.orderNumber} (${item.saleUnit || 'unit'})`,
                    });
                }
            }

            return { order: newOrder, items: insertedItems };
        });

        // 5. Emit KDS Socket.IO event AFTER transaction commits
        if (outletId && result.items.length > 0) {
            // Resolve table name for the event payload
            let tableNumber: string | undefined;
            if (orderData.tableId) {
                const [table] = await db
                    .select({ name: tables.name })
                    .from(tables)
                    .where(eq(tables.id, orderData.tableId))
                    .limit(1);
                tableNumber = table?.name;
            }

            // Build KDS event payload
            const kdsItems = result.items.map((item: any) => {
                const stationInfo = stationsByProduct.get(item.productId);
                return {
                    id: item.id,
                    productName: item.productName,
                    quantity: item.quantity,
                    modifiers: item.modifiers || [],
                    notes: item.notes,
                    station: stationInfo?.stationName || item.kitchenStation || 'hot',
                    status: 'pending',
                };
            });

            const kdsPayload = {
                id: result.order.id,
                orderId: result.order.id,
                orderNumber: result.order.orderNumber,
                tableNumber,
                items: kdsItems,
                priority: orderData.notes?.toLowerCase().includes('rush') ? 'rush' : 'normal',
                createdAt: new Date().toISOString(),
            };

            // Collect unique stations and emit to each station room
            const stationNames = new Set<string>();
            for (const item of kdsItems) {
                stationNames.add(item.station);
            }

            for (const stationName of stationNames) {
                emitKdsEvent(outletId, stationName, KDS_EVENTS.NEW_ORDER, kdsPayload);
            }

            // Also emit to outlet-wide room (if not already covered)
            if (stationNames.size === 0) {
                emitKdsEvent(outletId, null, KDS_EVENTS.NEW_ORDER, kdsPayload);
            }
        }

        res.status(201).json({
            success: true,
            orderId: result.order.id,
            orderNumber: result.order.orderNumber,
            total: totalAmount,
        });

    } catch (error: any) {
        console.error('[createOrder] Error:', error);
        res.status(500).json({ error: 'Failed to create order' });
    }
});

// --- GET ORDERS ---
router.get('/getOrders', authenticate(['waiter', 'captain', 'manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.user?.outletId;
        const list = await db
            .select()
            .from(orders)
            .where(outletId ? eq(orders.outletId, outletId) : undefined)
            .orderBy(desc(orders.createdAt))
            .limit(50); // Pagination in v2

        // Fetch items for these orders? For basic list we might not need items.
        // Assuming frontend fetches details separately or we join.
        // For speed, returning orders only for now.

        res.json(list);
    } catch (error) {
        console.error('[getOrders] Error:', error);
        res.status(500).json({ error: 'Failed to fetch orders' });
    }
});

export default router;
