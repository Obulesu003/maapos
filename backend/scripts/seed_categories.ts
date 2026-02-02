/**
 * Seed Default Stock Categories
 * Run with: npx ts-node scripts/seed_categories.ts
 */

import 'dotenv/config';
import { Pool } from 'pg';

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
    console.error('❌ DATABASE_URL not set');
    process.exit(1);
}

const pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

const DEFAULT_CATEGORIES = [
    { name: 'Cigarettes', type: 'sellable', icon: '🚬', hasNightPricing: true },
    { name: 'Coffee', type: 'sellable', icon: '☕', hasNightPricing: false },
    { name: 'Beverages', type: 'sellable', icon: '🥤', hasNightPricing: false },
    { name: 'Snacks', type: 'sellable', icon: '🍿', hasNightPricing: false },
    { name: 'Pan Masala', type: 'sellable', icon: '🍃', hasNightPricing: true },
    { name: 'Dairy', type: 'both', icon: '🥛', hasNightPricing: false },
    { name: 'Vegetables', type: 'ingredient', icon: '🥬', hasNightPricing: false },
    { name: 'Raw Materials', type: 'ingredient', icon: '📦', hasNightPricing: false },
];

async function seedCategories() {
    console.log('🚀 Seeding default categories...');

    try {
        // Get the first outlet ID
        const outletResult = await pool.query('SELECT id FROM outlets LIMIT 1');
        if (outletResult.rows.length === 0) {
            console.error('❌ No outlets found. Please create an outlet first.');
            process.exit(1);
        }
        const outletId = outletResult.rows[0].id;
        console.log(`📍 Using outlet: ${outletId}`);

        // Insert categories
        for (const cat of DEFAULT_CATEGORIES) {
            const existsResult = await pool.query(
                'SELECT id FROM stock_categories WHERE outlet_id = $1 AND name = $2',
                [outletId, cat.name]
            );

            if (existsResult.rows.length > 0) {
                console.log(`⏭️  Category "${cat.name}" already exists`);
                continue;
            }

            await pool.query(
                `INSERT INTO stock_categories (outlet_id, name, type, icon, has_night_pricing, sort_order, is_active) 
                 VALUES ($1, $2, $3, $4, $5, $6, true)`,
                [outletId, cat.name, cat.type, cat.icon, cat.hasNightPricing, DEFAULT_CATEGORIES.indexOf(cat)]
            );
            console.log(`✅ Created category: ${cat.name}`);
        }

        console.log('\n🎉 Done! Categories seeded successfully.');

        // Verify
        const countResult = await pool.query('SELECT COUNT(*) FROM stock_categories WHERE outlet_id = $1', [outletId]);
        console.log(`📊 Total categories for outlet: ${countResult.rows[0].count}`);

    } catch (error) {
        console.error('❌ Seeding failed:', error);
    } finally {
        await pool.end();
    }
}

seedCategories();
