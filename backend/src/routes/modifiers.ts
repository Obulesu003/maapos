import { Router, Response } from 'express';
import { db, modifierGroups, modifierOptions, productModifiers, products } from '../database/db';
import { eq, and, sql, inArray } from 'drizzle-orm';
import { authenticate, AuthenticatedRequest } from '../middleware/expressAuth';

const router = Router();

// --- Modifier Groups ---

// Get all modifier groups for an outlet
router.get('/getModifierGroups', authenticate(['manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.user?.outletId;
        const groups = await db.select().from(modifierGroups).where(eq(modifierGroups.outletId, outletId!));
        res.json(groups);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch modifier groups' });
    }
});

// Create a Modifier Group
router.post('/createModifierGroup', authenticate(['manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const outletId = req.user?.outletId;
        const { name, minSelect, maxSelect } = req.body;

        const [newGroup] = await db.insert(modifierGroups).values({
            outletId,
            name,
            minSelect,
            maxSelect
        }).returning();

        res.status(201).json({ success: true, group: newGroup });
    } catch (error) {
        res.status(500).json({ error: 'Failed to create modifier group' });
    }
});

// --- Modifier Options ---

// Add Option to Group
router.post('/addModifierOption', authenticate(['manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const { groupId, name, price } = req.body;

        const [newOption] = await db.insert(modifierOptions).values({
            groupId,
            name,
            price: String(price)
        }).returning();

        res.status(201).json({ success: true, option: newOption });
    } catch (error) {
        res.status(500).json({ error: 'Failed to add modifier option' });
    }
});

// Get Options for a Group
router.get('/getModifierOptions/:groupId', authenticate(['manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const { groupId } = req.params;
        const options = await db.select().from(modifierOptions).where(eq(modifierOptions.groupId, groupId as string));
        res.json(options);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch options' });
    }
});

// --- Product Linking ---

// Link Group to Product
router.post('/linkModifier', authenticate(['manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const { productId, groupId } = req.body;

        await db.insert(productModifiers).values({
            productId: productId as string,
            groupId: groupId as string
        });

        res.json({ success: true, message: 'Modifier group linked' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to link modifier' });
    }
});

// Get Modifiers for a Product (batch-fetch options instead of N+1)
router.get('/getProductModifiers/:productId', authenticate(['waiter', 'captain', 'manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const { productId } = req.params;

        // Fetch linked groups
        const links = await db
            .select({ group: modifierGroups })
            .from(productModifiers)
            .innerJoin(modifierGroups, eq(productModifiers.groupId, modifierGroups.id))
            .where(eq(productModifiers.productId, productId as string));

        if (links.length === 0) {
            return res.json([]);
        }

        // Batch-fetch all options for all groups in a single query
        const groupIds = links.map(link => link.group.id);
        const allOptions = await db
            .select()
            .from(modifierOptions)
            .where(inArray(modifierOptions.groupId, groupIds));

        // Group options by groupId in JS
        const optionsByGroupId = new Map<string, typeof allOptions>();
        for (const option of allOptions) {
            const key = option.groupId!;
            if (!optionsByGroupId.has(key)) optionsByGroupId.set(key, []);
            optionsByGroupId.get(key)!.push(option);
        }

        const result = links.map(link => ({
            ...link.group,
            options: optionsByGroupId.get(link.group.id) || []
        }));

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch product modifiers' });
    }
});

export default router;
