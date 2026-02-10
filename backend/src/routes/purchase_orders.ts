import express, { Request, Response } from 'express';
import { db, purchaseOrders, purchaseOrderItems, stockItems, inventoryTransactions } from '../database/db';
import { eq, desc, sql, count, inArray } from 'drizzle-orm';
import { authenticate, AuthenticatedRequest } from '../middleware/expressAuth';
import { z } from 'zod';

const router = express.Router();

// Get All POs (with LEFT JOIN instead of N+1, paginated)
router.get('/getPurchaseOrders', authenticate(['admin', 'manager']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 50, 1), 200);
        const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);

        // Get total count
        const [{ total }] = await db.select({ total: count() }).from(purchaseOrders);

        // Fetch POs with pagination
        const pos = await db.select().from(purchaseOrders)
            .orderBy(desc(purchaseOrders.createdAt))
            .limit(limit)
            .offset(offset);

        if (pos.length === 0) {
            return res.json({ data: [], total: Number(total) });
        }

        // Batch-fetch all items for the page of POs in a single query
        const poIds = pos.map(po => po.id);
        const allItems = await db.select({
            id: purchaseOrderItems.id,
            purchaseOrderId: purchaseOrderItems.purchaseOrderId,
            stockItemId: purchaseOrderItems.stockItemId,
            quantity: purchaseOrderItems.quantity,
            unitCost: purchaseOrderItems.unitCost,
            totalCost: purchaseOrderItems.totalCost,
            stockItemName: stockItems.name,
            unit: stockItems.unit
        })
            .from(purchaseOrderItems)
            .leftJoin(stockItems, eq(purchaseOrderItems.stockItemId, stockItems.id))
            .where(inArray(purchaseOrderItems.purchaseOrderId, poIds));

        // Group items by PO ID in JS
        const itemsByPoId = new Map<string, typeof allItems>();
        for (const item of allItems) {
            const key = item.purchaseOrderId!;
            if (!itemsByPoId.has(key)) itemsByPoId.set(key, []);
            itemsByPoId.get(key)!.push(item);
        }

        const posWithItems = pos.map(po => ({
            ...po,
            items: itemsByPoId.get(po.id) || []
        }));

        res.json({ data: posWithItems, total: Number(total) });
    } catch (error) {
        console.error('Get POs Error:', error);
        res.status(500).json({ error: 'Failed to fetch purchase orders' });
    }
});

const CreatePOSchema = z.object({
    supplierName: z.string().min(1),
    status: z.enum(['draft', 'ordered', 'received', 'cancelled']).default('ordered'),
    items: z.array(z.object({
        stockItemId: z.string().uuid(),
        quantity: z.number().positive(),
        unitCost: z.number().nonnegative()
    }))
});

// Create PO
router.post('/createPurchaseOrder', authenticate(['admin', 'manager']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const { supplierName, status, items } = CreatePOSchema.parse(req.body);
        const outletId = req.user?.outletId;

        if (!outletId) return res.status(400).json({ error: 'Outlet ID missing' });

        const totalAmount = items.reduce((sum, item) => sum + (item.quantity * item.unitCost), 0);

        await db.transaction(async (tx) => {
            // 1. Create Header
            const [po] = await tx.insert(purchaseOrders).values({
                outletId,
                supplierName,
                status,
                totalAmount: totalAmount.toString()
            }).returning();

            // 2. Create Items
            if (items.length > 0) {
                await tx.insert(purchaseOrderItems).values(items.map(item => ({
                    purchaseOrderId: po.id,
                    stockItemId: item.stockItemId,
                    quantity: item.quantity.toString(),
                    unitCost: item.unitCost.toString(),
                    totalCost: (item.quantity * item.unitCost).toString()
                })));
            }

            // 3. If Status is RECEIVED immediately (unlikely but possible), update stock
            if (status === 'received') {
                for (const item of items) {
                    // Update Stock
                    await tx.execute(
                        sql`UPDATE stock_items SET current_stock = current_stock + ${item.quantity} WHERE id = ${item.stockItemId}`
                    );

                    // Log Transaction
                    await tx.insert(inventoryTransactions).values({
                        outletId,
                        stockItemId: item.stockItemId,
                        type: 'purchase',
                        quantity: item.quantity,
                        orderId: po.id, // Linking to PO ID as orderId (Schema allows UUID)
                        staffId: req.user!.sub,
                        costAtTime: item.unitCost.toString(),
                        notes: `PO Received: ${po.id}`
                    });
                }
            }
        });

        res.json({ success: true, message: 'Purchase Order created' });
    } catch (error) {
        console.error('Create PO Error:', error);
        res.status(500).json({ error: 'Failed to create purchase order' });
    }
});

export default router;
