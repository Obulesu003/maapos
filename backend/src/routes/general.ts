import { Router, Response } from 'express';
import { db, staff, tables, customers, discounts, categories } from '../database/db';
import { eq, and, desc } from 'drizzle-orm';
import { authenticate, AuthenticatedRequest } from '../middleware/expressAuth';
import bcrypt from 'bcrypt';

const router = Router();

// --- STAFF ---
router.get('/getStaff', authenticate(['manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.user?.outletId;
        const list = await db
            .select({
                id: staff.id,
                name: staff.name,
                role: staff.role,
                phone: staff.phone,
                isActive: staff.isActive,
            })
            .from(staff)
            .where(outletId ? eq(staff.outletId, outletId) : undefined);

        res.json(list);
    } catch (error) {
        console.error('[getStaff] Error:', error);
        res.status(500).json({ error: 'Failed to fetch staff' });
    }
});

// --- TABLES ---
router.get('/getTables', authenticate(['waiter', 'captain', 'manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.user?.outletId;
        const list = await db
            .select()
            .from(tables)
            .where(outletId ? eq(tables.outletId, outletId) : undefined)
            .orderBy(tables.name);

        res.json(list);
    } catch (error) {
        console.error('[getTables] Error:', error);
        res.status(500).json({ error: 'Failed to fetch tables' });
    }
});

// --- CUSTOMERS ---
router.get('/getCustomers', authenticate(['waiter', 'captain', 'manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.user?.outletId;
        const list = await db
            .select()
            .from(customers)
            .where(outletId ? eq(customers.outletId, outletId) : undefined)
            .orderBy(desc(customers.totalSpent));

        res.json(list);
    } catch (error) {
        console.error('[getCustomers] Error:', error);
        res.status(500).json({ error: 'Failed to fetch customers' });
    }
});

// --- DISCOUNTS ---
router.get('/getDiscounts', authenticate(['waiter', 'captain', 'manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.user?.outletId;
        const list = await db
            .select()
            .from(discounts)
            .where(and(eq(discounts.outletId, outletId!), eq(discounts.isActive, true)));

        res.json(list);
    } catch (error) {
        console.error('[getDiscounts] Error:', error);
        res.status(500).json({ error: 'Failed to fetch discounts' });
    }
});

// --- VERIFY PIN ---
router.post('/verifyPin', authenticate(['waiter', 'captain', 'manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const { pin } = req.body;
        const outletId = req.user?.outletId;

        if (!pin) return res.status(400).json({ error: 'PIN required' });

        const managers = await db
            .select()
            .from(staff)
            .where(and(eq(staff.outletId, outletId!), eq(staff.isActive, true)));

        const authorizedStaff = managers.filter(s => s.role === 'manager' || s.role === 'admin');

        let isValid = false;
        for (const m of authorizedStaff) {
            if (await bcrypt.compare(pin, m.pin)) {
                isValid = true;
                break;
            }
        }

        if (isValid) res.json({ success: true });
        else res.status(403).json({ error: 'Invalid Manager PIN' });

    } catch (error) {
        console.error('[verifyPin] Error:', error);
        res.status(500).json({ error: 'Verification failed' });
    }
});

// Update Category (Rename, Reorder, Toggle)
router.put('/updateCategory/:id', authenticate(['manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.user?.outletId;
        const categoryId = req.params.id as string;
        const { name, sortOrder, isActive } = req.body;

        const updates: any = {};
        if (name) updates.name = name;
        if (sortOrder !== undefined) updates.sortOrder = sortOrder;
        if (isActive !== undefined) updates.isActive = isActive;

        const [updated] = await db
            .update(categories)
            .set(updates)
            .where(and(eq(categories.id, categoryId), eq(categories.outletId, outletId!)))
            .returning();

        if (!updated) {
            return res.status(404).json({ error: 'Category not found' });
        }

        res.json({ success: true, category: updated });
    } catch (error) {
        console.error('[updateCategory] Error:', error);
        res.status(500).json({ error: 'Failed to update category' });
    }
});

export default router;
