import express, { Request, Response } from 'express';
import { db, purchaseOrders, purchaseOrderItems, stockItems, inventoryTransactions } from '../database/db';
import { eq, desc, sql } from 'drizzle-orm';
import { authenticate, AuthenticatedRequest } from '../middleware/expressAuth';
import { z } from 'zod';

const router = express.Router();

// Get All POs
router.get('/getPurchaseOrders', authenticate(['admin', 'manager']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const pos = await db.select().from(purchaseOrders).orderBy(desc(purchaseOrders.createdAt));

        // Fetch items for each PO (N+1 query but acceptable for low volume)
        const posWithItems = await Promise.all(pos.map(async (po) => {
            const items = await db.select({
                id: purchaseOrderItems.id,
                stockItemId: purchaseOrderItems.stockItemId,
                quantity: purchaseOrderItems.quantity,
                unitCost: purchaseOrderItems.unitCost,
                totalCost: purchaseOrderItems.totalCost,
                stockItemName: stockItems.name,
                unit: stockItems.unit
            })
                .from(purchaseOrderItems)
                .leftJoin(stockItems, eq(purchaseOrderItems.stockItemId, stockItems.id))
                .where(eq(purchaseOrderItems.purchaseOrderId, po.id));

            return { ...po, items };
        }));

        res.json(posWithItems);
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
