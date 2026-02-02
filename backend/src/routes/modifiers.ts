import { Router, Response } from 'express';
import { db, modifierGroups, modifierOptions, productModifiers, products } from '../database/db';
import { eq, and } from 'drizzle-orm';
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

// Get Modifiers for a Product (Deep fetch)
router.get('/getProductModifiers/:productId', authenticate(['waiter', 'captain', 'manager', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
        const { productId } = req.params;

        // Fetch linked groups
        const links = await db
            .select({ group: modifierGroups })
            .from(productModifiers)
            .innerJoin(modifierGroups, eq(productModifiers.groupId, modifierGroups.id))
            .where(eq(productModifiers.productId, productId as string));

        // For each group, fetch options
        const result = await Promise.all(links.map(async (link) => {
            const options = await db
                .select()
                .from(modifierOptions)
                .where(eq(modifierOptions.groupId, link.group.id));

            return {
                ...link.group,
                options
            };
        }));

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch product modifiers' });
    }
});

export default router;
