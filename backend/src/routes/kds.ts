import { Router, Response } from 'express';
import { db, orders, orderItems, kitchenStations, productStations, products } from '../database/db';
import { eq, and, sql, gte, desc, asc, inArray } from 'drizzle-orm';
import { authenticate, AuthenticatedRequest } from '../middleware/expressAuth';
import { emitKdsEvent, KDS_EVENTS } from '../services/socketio';
import { z } from 'zod';

const router = Router();

// ============================================
// Zod Schemas
// ============================================

const ItemUpdateSchema = z.object({
    kotStatus: z.enum(['pending', 'preparing', 'ready']).optional(),
    kdsStatus: z.enum(['pending', 'in-progress', 'ready', 'bumped']).optional(),
}).refine(data => data.kotStatus || data.kdsStatus, {
    message: 'Either kotStatus or kdsStatus must be provided',
});

const BumpQuerySchema = z.object({
    station: z.string().min(1, 'station query param required'),
});

const RecallBodySchema = z.object({
    station: z.string().optional(),
});

const CreateStationSchema = z.object({
    outletId: z.string().uuid().optional(),
    name: z.string().min(1).max(50),
    emoji: z.string().max(10).optional(),
    displayOrder: z.number().int().optional(),
    isActive: z.boolean().optional(),
    targetTatMinutes: z.number().int().optional(),
});

const UpdateStationSchema = z.object({
    name: z.string().min(1).max(50).optional(),
    emoji: z.string().max(10).optional(),
    displayOrder: z.number().int().optional(),
    isActive: z.boolean().optional(),
    targetTatMinutes: z.number().int().optional(),
});

const AssignProductsSchema = z.object({
    productIds: z.array(z.string().uuid()),
});

// ============================================
// KDS Order Endpoints
// ============================================

// GET /api/kds/orders — active orders filtered by station
router.get('/kds/orders', authenticate(['captain', 'manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.query.outletId as string || req.user?.outletId;
        const stationFilter = req.query.station as string | undefined;
        const statusFilter = req.query.status as string | undefined;

        if (!outletId) {
            return res.status(400).json({ error: 'outletId required' });
        }

        // Default statuses: pending, preparing, in-progress
        const statuses = statusFilter
            ? statusFilter.split(',').map(s => s.trim())
            : ['pending', 'preparing', 'in-progress'];

        // Fetch active orders for this outlet
        const activeOrders = await db
            .select()
            .from(orders)
            .where(and(
                eq(orders.outletId, outletId),
                inArray(orders.status, ['active', 'ready'])
            ))
            .orderBy(asc(orders.createdAt));

        if (activeOrders.length === 0) {
            return res.json([]);
        }

        const orderIds = activeOrders.map(o => o.id);

        // Build item conditions: match statuses and optionally filter by station
        const conditions = [
            inArray(orderItems.orderId, orderIds),
            inArray(orderItems.kotStatus, statuses),
        ];

        if (stationFilter) {
            // Filter items by kitchenStation varchar (legacy) OR by stationId via kitchen_stations name
            const [station] = await db
                .select({ id: kitchenStations.id })
                .from(kitchenStations)
                .where(and(
                    eq(kitchenStations.outletId, outletId),
                    eq(kitchenStations.name, stationFilter)
                ))
                .limit(1);

            if (station) {
                conditions.push(
                    sql`(${orderItems.stationId} = ${station.id} OR ${orderItems.kitchenStation} = ${stationFilter})`
                );
            } else {
                // Fall back to varchar match only
                conditions.push(eq(orderItems.kitchenStation, stationFilter));
            }
        }

        const items = await db
            .select()
            .from(orderItems)
            .where(and(...conditions))
            .orderBy(asc(orderItems.createdAt));

        // Group items by order, attach order metadata
        const orderMap = new Map(activeOrders.map(o => [o.id, { ...o, items: [] as typeof items }]));
        for (const item of items) {
            const order = orderMap.get(item.orderId!);
            if (order) {
                order.items.push(item);
            }
        }

        // Return only orders that have matching items, rush (notes containing 'rush') first, then oldest first
        const result = Array.from(orderMap.values())
            .filter(o => o.items.length > 0)
            .sort((a, b) => {
                const aRush = a.notes?.toLowerCase().includes('rush') ? 0 : 1;
                const bRush = b.notes?.toLowerCase().includes('rush') ? 0 : 1;
                if (aRush !== bRush) return aRush - bRush;
                return new Date(a.createdAt!).getTime() - new Date(b.createdAt!).getTime();
            });

        res.json(result);
    } catch (error) {
        console.error('[kds/orders] Error:', error);
        res.status(500).json({ error: 'Failed to fetch KDS orders' });
    }
});

// PATCH /api/kds/orders/:orderId/items/:itemId — update single item kotStatus
router.patch('/kds/orders/:orderId/items/:itemId', authenticate(['captain', 'manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const orderId = req.params.orderId as string;
        const itemId = req.params.itemId as string;
        const validation = ItemUpdateSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({ error: 'Validation failed', details: validation.error.flatten() });
        }

        const { kotStatus, kdsStatus } = validation.data;
        const now = new Date();

        const updateData: Record<string, any> = {};
        if (kotStatus) updateData.kotStatus = kotStatus;
        if (kdsStatus) updateData.kdsStatus = kdsStatus;

        // Set timestamps based on status
        if (kdsStatus === 'in-progress' && !updateData.startedAt) {
            updateData.startedAt = now;
        }
        if (kdsStatus === 'bumped' || kotStatus === 'ready') {
            updateData.bumpedAt = now;
        }

        const [updated] = await db
            .update(orderItems)
            .set(updateData)
            .where(and(eq(orderItems.id, itemId), eq(orderItems.orderId, orderId)))
            .returning();

        if (!updated) {
            return res.status(404).json({ error: 'Order item not found' });
        }

        // Fetch order for outletId
        const [order] = await db
            .select({ outletId: orders.outletId, id: orders.id, status: orders.status })
            .from(orders)
            .where(eq(orders.id, orderId))
            .limit(1);

        if (order?.outletId) {
            emitKdsEvent(order.outletId, updated.kitchenStation, KDS_EVENTS.ITEM_UPDATE, {
                orderId,
                itemId,
                kotStatus: updated.kotStatus,
                kdsStatus: updated.kdsStatus,
                startedAt: updated.startedAt,
                bumpedAt: updated.bumpedAt,
            });
        }

        // Auto-complete: check if all items for this order are 'ready' or 'bumped'
        if ((kotStatus === 'ready' || kdsStatus === 'bumped') && order) {
            await checkAndCompleteOrder(orderId, order.outletId!);
        }

        res.json({ success: true, item: updated });
    } catch (error) {
        console.error('[kds/items/update] Error:', error);
        res.status(500).json({ error: 'Failed to update item status' });
    }
});

// PATCH /api/kds/orders/:orderId/bump — bump ALL items for a station
router.patch('/kds/orders/:orderId/bump', authenticate(['captain', 'manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const orderId = req.params.orderId as string;
        const stationParse = BumpQuerySchema.safeParse({ station: req.query.station });

        if (!stationParse.success) {
            return res.status(400).json({ error: 'station query param required' });
        }

        const stationName = stationParse.data.station;
        const now = new Date();

        // Fetch order
        const [order] = await db
            .select({ outletId: orders.outletId, id: orders.id })
            .from(orders)
            .where(eq(orders.id, orderId))
            .limit(1);

        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }

        // Resolve station ID
        const [station] = await db
            .select({ id: kitchenStations.id })
            .from(kitchenStations)
            .where(and(
                eq(kitchenStations.outletId, order.outletId!),
                eq(kitchenStations.name, stationName)
            ))
            .limit(1);

        // Bump all matching items in a transaction
        const bumpedItems = await db.transaction(async (tx) => {
            const stationCondition = station
                ? sql`(${orderItems.stationId} = ${station.id} OR ${orderItems.kitchenStation} = ${stationName})`
                : eq(orderItems.kitchenStation, stationName);

            const updated = await tx
                .update(orderItems)
                .set({
                    kotStatus: 'ready',
                    kdsStatus: 'bumped',
                    bumpedAt: now
                })
                .where(and(
                    eq(orderItems.orderId, orderId),
                    stationCondition,
                    sql`${orderItems.kotStatus} != 'ready'`
                ))
                .returning();

            return updated;
        });

        // Emit events after transaction commits
        for (const item of bumpedItems) {
            emitKdsEvent(order.outletId!, stationName, KDS_EVENTS.ITEM_UPDATE, {
                orderId,
                itemId: item.id,
                kotStatus: 'ready',
                bumpedAt: now,
            });
        }

        // Auto-complete check
        await checkAndCompleteOrder(orderId, order.outletId!);

        res.json({ success: true, bumpedCount: bumpedItems.length, items: bumpedItems });
    } catch (error) {
        console.error('[kds/bump] Error:', error);
        res.status(500).json({ error: 'Failed to bump order items' });
    }
});

// POST /api/kds/orders/:orderId/recall — reset bumped items to pending
router.post('/kds/orders/:orderId/recall', authenticate(['captain', 'manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const orderId = req.params.orderId as string;
        const bodyParse = RecallBodySchema.safeParse(req.body);
        const stationName = bodyParse.success ? bodyParse.data.station : undefined;

        const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);

        // Fetch order
        const [order] = await db
            .select({ outletId: orders.outletId, id: orders.id })
            .from(orders)
            .where(eq(orders.id, orderId))
            .limit(1);

        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }

        // Build conditions: bumped items within 15 min window
        const conditions = [
            eq(orderItems.orderId, orderId),
            eq(orderItems.kotStatus, 'ready'),
            sql`${orderItems.bumpedAt} IS NOT NULL`,
            gte(orderItems.bumpedAt, fifteenMinutesAgo),
        ];

        if (stationName) {
            const [station] = await db
                .select({ id: kitchenStations.id })
                .from(kitchenStations)
                .where(and(
                    eq(kitchenStations.outletId, order.outletId!),
                    eq(kitchenStations.name, stationName)
                ))
                .limit(1);

            if (station) {
                conditions.push(
                    sql`(${orderItems.stationId} = ${station.id} OR ${orderItems.kitchenStation} = ${stationName})`
                );
            } else {
                conditions.push(eq(orderItems.kitchenStation, stationName));
            }
        }

        const recalled = await db
            .update(orderItems)
            .set({
                kotStatus: 'pending',
                kdsStatus: 'pending',
                bumpedAt: null,
                recalledAt: new Date(),
            })
            .where(and(...conditions))
            .returning();

        if (recalled.length === 0) {
            return res.status(400).json({ error: 'No eligible items to recall (must be bumped within 15 minutes)' });
        }

        // If order was marked ready, revert to active
        await db
            .update(orders)
            .set({ status: 'active', updatedAt: new Date() })
            .where(and(eq(orders.id, orderId), eq(orders.status, 'ready')));

        // Emit events
        for (const item of recalled) {
            emitKdsEvent(order.outletId!, item.kitchenStation, KDS_EVENTS.ITEM_UPDATE, {
                orderId,
                itemId: item.id,
                kotStatus: 'pending',
                bumpedAt: null,
            });
        }

        res.json({ success: true, recalledCount: recalled.length, items: recalled });
    } catch (error) {
        console.error('[kds/recall] Error:', error);
        res.status(500).json({ error: 'Failed to recall order' });
    }
});

// ============================================
// KDS Analytics Endpoints
// ============================================

// GET /api/kds/allday — aggregated item counts for today
router.get('/kds/allday', authenticate(['captain', 'manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.query.outletId as string || req.user?.outletId;
        const stationName = req.query.station as string | undefined;
        const dateParam = req.query.date as string | undefined;

        if (!outletId) {
            return res.status(400).json({ error: 'outletId required' });
        }

        // Use provided date or today
        const targetDate = dateParam ? new Date(dateParam) : new Date();
        const startOfDay = new Date(targetDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(targetDate);
        endOfDay.setHours(23, 59, 59, 999);

        const conditions = [
            eq(orders.outletId, outletId),
            gte(orders.createdAt, startOfDay),
            sql`${orders.createdAt} <= ${endOfDay}`,
        ];

        let stationCondition: any = undefined;
        if (stationName) {
            const [station] = await db
                .select({ id: kitchenStations.id })
                .from(kitchenStations)
                .where(and(
                    eq(kitchenStations.outletId, outletId),
                    eq(kitchenStations.name, stationName)
                ))
                .limit(1);

            if (station) {
                stationCondition = sql`(${orderItems.stationId} = ${station.id} OR ${orderItems.kitchenStation} = ${stationName})`;
            } else {
                stationCondition = eq(orderItems.kitchenStation, stationName);
            }
        }

        const allDayQuery = db
            .select({
                productName: orderItems.productName,
                totalQuantity: sql<number>`SUM(${orderItems.quantity})`.as('total_quantity'),
                kitchenStation: orderItems.kitchenStation,
            })
            .from(orderItems)
            .innerJoin(orders, eq(orderItems.orderId, orders.id))
            .where(and(...conditions, stationCondition))
            .groupBy(orderItems.productName, orderItems.kitchenStation)
            .orderBy(sql`SUM(${orderItems.quantity}) DESC`);

        const result = await allDayQuery;

        res.json(result);
    } catch (error) {
        console.error('[kds/allday] Error:', error);
        res.status(500).json({ error: 'Failed to fetch all-day counts' });
    }
});

// GET /api/kds/metrics — rolling average TAT per station
router.get('/kds/metrics', authenticate(['captain', 'manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.query.outletId as string || req.user?.outletId;
        const stationName = req.query.station as string | undefined;
        const windowMinutes = parseInt(req.query.window as string) || 60;

        if (!outletId) {
            return res.status(400).json({ error: 'outletId required' });
        }

        const windowStart = new Date(Date.now() - windowMinutes * 60 * 1000);

        const conditions = [
            eq(orders.outletId, outletId),
            sql`${orderItems.bumpedAt} IS NOT NULL`,
            gte(orderItems.bumpedAt, windowStart),
        ];

        if (stationName) {
            const [station] = await db
                .select({ id: kitchenStations.id })
                .from(kitchenStations)
                .where(and(
                    eq(kitchenStations.outletId, outletId),
                    eq(kitchenStations.name, stationName)
                ))
                .limit(1);

            if (station) {
                conditions.push(
                    sql`(${orderItems.stationId} = ${station.id} OR ${orderItems.kitchenStation} = ${stationName})`
                );
            } else {
                conditions.push(eq(orderItems.kitchenStation, stationName));
            }
        }

        // Average TAT per station
        const avgTat = await db
            .select({
                kitchenStation: orderItems.kitchenStation,
                avgTatMinutes: sql<number>`AVG(EXTRACT(EPOCH FROM (${orderItems.bumpedAt} - ${orders.createdAt})) / 60)`.as('avg_tat_minutes'),
                itemCount: sql<number>`COUNT(*)`.as('item_count'),
            })
            .from(orderItems)
            .innerJoin(orders, eq(orderItems.orderId, orders.id))
            .where(and(...conditions))
            .groupBy(orderItems.kitchenStation);

        // Top 10 slowest items
        const slowestItems = await db
            .select({
                productName: orderItems.productName,
                kitchenStation: orderItems.kitchenStation,
                tatMinutes: sql<number>`EXTRACT(EPOCH FROM (${orderItems.bumpedAt} - ${orders.createdAt})) / 60`.as('tat_minutes'),
                orderId: orderItems.orderId,
            })
            .from(orderItems)
            .innerJoin(orders, eq(orderItems.orderId, orders.id))
            .where(and(...conditions))
            .orderBy(desc(sql`EXTRACT(EPOCH FROM (${orderItems.bumpedAt} - ${orders.createdAt}))`))
            .limit(10);

        res.json({ avgTat, slowestItems });
    } catch (error) {
        console.error('[kds/metrics] Error:', error);
        res.status(500).json({ error: 'Failed to fetch KDS metrics' });
    }
});

// ============================================
// Station CRUD
// ============================================

// GET /api/kds/stations — list stations for outlet
router.get('/kds/stations', authenticate(['captain', 'manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.query.outletId as string || req.user?.outletId;

        if (!outletId) {
            return res.status(400).json({ error: 'outletId required' });
        }

        const stations = await db
            .select()
            .from(kitchenStations)
            .where(eq(kitchenStations.outletId, outletId))
            .orderBy(asc(kitchenStations.displayOrder));

        res.json(stations);
    } catch (error) {
        console.error('[kds/stations] Error:', error);
        res.status(500).json({ error: 'Failed to fetch stations' });
    }
});

// POST /api/kds/stations — create station (admin only)
router.post('/kds/stations', authenticate(['admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const validation = CreateStationSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({ error: 'Validation failed', details: validation.error.flatten() });
        }

        const data = validation.data;
        const outletId = data.outletId || req.user?.outletId;

        if (!outletId) {
            return res.status(400).json({ error: 'outletId required' });
        }

        const [newStation] = await db
            .insert(kitchenStations)
            .values({
                outletId,
                name: data.name,
                emoji: data.emoji,
                displayOrder: data.displayOrder ?? 0,
                isActive: data.isActive ?? true,
                targetTatMinutes: data.targetTatMinutes ?? 10,
            })
            .returning();

        emitKdsEvent(outletId, null, KDS_EVENTS.STATION_UPDATE, {
            action: 'created',
            station: newStation,
        });

        res.status(201).json({ success: true, station: newStation });
    } catch (error) {
        console.error('[kds/stations/create] Error:', error);
        res.status(500).json({ error: 'Failed to create station' });
    }
});

// PUT /api/kds/stations/:id — update station (admin only)
router.put('/kds/stations/:id', authenticate(['admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const stationId = req.params.id as string;
        const validation = UpdateStationSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({ error: 'Validation failed', details: validation.error.flatten() });
        }

        const data = validation.data;

        const [updated] = await db
            .update(kitchenStations)
            .set({
                ...data,
                updatedAt: new Date(),
            })
            .where(eq(kitchenStations.id, stationId))
            .returning();

        if (!updated) {
            return res.status(404).json({ error: 'Station not found' });
        }

        emitKdsEvent(updated.outletId!, null, KDS_EVENTS.STATION_UPDATE, {
            action: 'updated',
            station: updated,
        });

        res.json({ success: true, station: updated });
    } catch (error) {
        console.error('[kds/stations/update] Error:', error);
        res.status(500).json({ error: 'Failed to update station' });
    }
});

// DELETE /api/kds/stations/:id — soft delete (admin only)
router.delete('/kds/stations/:id', authenticate(['admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const stationId = req.params.id as string;

        const [updated] = await db
            .update(kitchenStations)
            .set({ isActive: false, updatedAt: new Date() })
            .where(eq(kitchenStations.id, stationId))
            .returning();

        if (!updated) {
            return res.status(404).json({ error: 'Station not found' });
        }

        emitKdsEvent(updated.outletId!, null, KDS_EVENTS.STATION_UPDATE, {
            action: 'deleted',
            station: updated,
        });

        res.json({ success: true, station: updated });
    } catch (error) {
        console.error('[kds/stations/delete] Error:', error);
        res.status(500).json({ error: 'Failed to delete station' });
    }
});

// ============================================
// Product-Station Assignment
// ============================================

// GET /api/kds/stations/:id/products — get assigned products for a station
router.get('/kds/stations/:id/products', authenticate(['captain', 'manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const stationId = req.params.id as string;

        // Get all product assignments for this station
        const assignments = await db
            .select({
                productId: productStations.productId,
                stationId: productStations.stationId,
                productName: products.name,
                productCategory: products.categoryId,
                productPrice: products.price,
                productImageUrl: products.imageUrl,
            })
            .from(productStations)
            .innerJoin(products, eq(productStations.productId, products.id))
            .where(eq(productStations.stationId, stationId));

        res.json(assignments);
    } catch (error) {
        console.error('[kds/stations/products] Error:', error);
        res.status(500).json({ error: 'Failed to fetch station products' });
    }
});

// POST /api/kds/stations/:id/products — assign products to a station (replaces all)
router.post('/kds/stations/:id/products', authenticate(['admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const stationId = req.params.id as string;
        const validation = AssignProductsSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({ error: 'Validation failed', details: validation.error.flatten() });
        }

        const { productIds } = validation.data;

        // Verify station exists
        const [station] = await db
            .select()
            .from(kitchenStations)
            .where(eq(kitchenStations.id, stationId))
            .limit(1);

        if (!station) {
            return res.status(404).json({ error: 'Station not found' });
        }

        // Use transaction to replace all assignments atomically
        await db.transaction(async (tx) => {
            // Remove all existing assignments for this station
            await tx
                .delete(productStations)
                .where(eq(productStations.stationId, stationId));

            // Add new assignments
            if (productIds.length > 0) {
                const values = productIds.map(productId => ({
                    productId,
                    stationId,
                }));
                await tx.insert(productStations).values(values);
            }
        });

        emitKdsEvent(station.outletId!, null, KDS_EVENTS.STATION_UPDATE, {
            action: 'products_updated',
            stationId,
            productIds,
        });

        res.json({ success: true, stationId, productCount: productIds.length });
    } catch (error) {
        console.error('[kds/stations/products/assign] Error:', error);
        res.status(500).json({ error: 'Failed to assign products' });
    }
});

// DELETE /api/kds/stations/:id/products/:productId — remove single product from station
router.delete('/kds/stations/:stationId/products/:productId', authenticate(['admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const stationId = req.params.stationId as string;
        const productId = req.params.productId as string;

        await db
            .delete(productStations)
            .where(and(
                eq(productStations.stationId, stationId),
                eq(productStations.productId, productId)
            ));

        const [station] = await db
            .select()
            .from(kitchenStations)
            .where(eq(kitchenStations.id, stationId))
            .limit(1);

        if (station) {
            emitKdsEvent(station.outletId!, null, KDS_EVENTS.STATION_UPDATE, {
                action: 'product_removed',
                stationId,
                productId,
            });
        }

        res.json({ success: true });
    } catch (error) {
        console.error('[kds/stations/products/remove] Error:', error);
        res.status(500).json({ error: 'Failed to remove product' });
    }
});

// ============================================
// Helper: Auto-complete order
// ============================================

async function checkAndCompleteOrder(orderId: string, outletId: string): Promise<void> {
    // Count items that are NOT ready
    const [pending] = await db
        .select({
            count: sql<number>`COUNT(*)`.as('count'),
        })
        .from(orderItems)
        .where(and(
            eq(orderItems.orderId, orderId),
            sql`${orderItems.kotStatus} != 'ready'`
        ));

    if (pending && Number(pending.count) === 0) {
        // All items are ready — mark order as ready
        await db
            .update(orders)
            .set({ status: 'ready', updatedAt: new Date() })
            .where(eq(orders.id, orderId));

        emitKdsEvent(outletId, null, KDS_EVENTS.ORDER_COMPLETE, { orderId });
    }
}

export default router;
