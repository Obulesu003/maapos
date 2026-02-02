import dotenv from 'dotenv';
dotenv.config(); // Load envs FIRST

import { db, stockItems, ingredients, products, outlets, purchaseOrders } from '../src/database/db';
import { count } from 'drizzle-orm';

async function checkData() {
    console.log('🔍 Checking Azure Database Content...');
    const dbUrl = process.env.DATABASE_URL || 'NOT_SET';
    console.log('Database URL:', dbUrl.includes('postgres') ? dbUrl.split('@')[1] : dbUrl);

    try {
        // 1. Check Outlets
        const allOutlets = await db.select().from(outlets);
        console.log(`\n🏢 Outlets Found: ${allOutlets.length}`);
        allOutlets.forEach(o => console.log(` - [${o.id}] ${o.name}`));

        // 2. Check Ingredients (Legacy Table)
        try {
            // @ts-ignore
            const allLegacy = await db.select().from(ingredients);
            console.log(`\n👴 Ingredients (Legacy Table): ${allLegacy.length}`);
            if (allLegacy.length > 0) {
                console.log('First 3 items:');
                allLegacy.slice(0, 3).forEach(i => console.log(` - ${i.name} (Stock: ${i.currentStock})`));
            }
        } catch (e) {
            console.log('\n⚠️ Could not query legacy ingredients table (might be removed or renamed).', e);
        }

        // 3. Check Stock Items (New System)
        const allStock = await db.select().from(stockItems);
        console.log(`\n📦 Stock Items (New Table): ${allStock.length}`);
        if (allStock.length > 0) {
            console.log('First 3 items:');
            allStock.slice(0, 3).forEach(i => console.log(` - ${i.name} (Cat: ${i.category}, Stock: ${i.currentStock})`));
        }

        // 4. Check Products
        const allProducts = await db.select().from(products);
        console.log(`\n🍔 Menu Products: ${allProducts.length}`);

        // 5. Purchase Orders
        const allPOs = await db.select().from(purchaseOrders);
        console.log(`\n📝 Purchase Orders: ${allPOs.length}`);

    } catch (error) {
        console.error('❌ Check Failed:', error);
    }
    process.exit(0);
}

checkData();
