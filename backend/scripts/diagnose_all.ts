/**
 * Comprehensive Diagnostic Script
 * Run with: npx ts-node scripts/diagnose_all.ts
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

async function diagnose() {
    console.log('🔍 COMPREHENSIVE INVENTORY DIAGNOSTIC\n');
    console.log('='.repeat(50));

    try {
        // 1. Check outlets
        console.log('\n📍 OUTLETS:');
        const outlets = await pool.query('SELECT id, name FROM outlets');
        outlets.rows.forEach(o => console.log(`   - ${o.name} (${o.id})`));

        // 2. Check stock categories
        console.log('\n📁 STOCK CATEGORIES:');
        const categories = await pool.query('SELECT id, name, type, outlet_id FROM stock_categories');
        console.log(`   Total: ${categories.rows.length}`);
        categories.rows.forEach(c => console.log(`   - ${c.name} (outlet: ${c.outlet_id?.slice(0, 8)}...)`));

        // 3. Check stock items
        console.log('\n📦 STOCK ITEMS:');
        const items = await pool.query(`
            SELECT id, name, category, outlet_id, current_stock, sell_price 
            FROM stock_items 
            ORDER BY created_at DESC 
            LIMIT 20
        `);
        console.log(`   Total: ${items.rows.length}`);
        items.rows.forEach(i => console.log(`   - ${i.name} (cat: ${i.category}, stock: ${i.current_stock}, outlet: ${i.outlet_id?.slice(0, 8)}...)`));

        // 4. Check if outlet IDs match
        console.log('\n🔗 OUTLET CONSISTENCY CHECK:');
        const outletId = outlets.rows[0]?.id;
        const itemsForOutlet = await pool.query('SELECT COUNT(*) FROM stock_items WHERE outlet_id = $1', [outletId]);
        const catsForOutlet = await pool.query('SELECT COUNT(*) FROM stock_categories WHERE outlet_id = $1', [outletId]);
        console.log(`   Items for main outlet: ${itemsForOutlet.rows[0].count}`);
        console.log(`   Categories for main outlet: ${catsForOutlet.rows[0].count}`);

        // 5. Check items with wrong/missing outlet
        const orphanItems = await pool.query('SELECT COUNT(*) FROM stock_items WHERE outlet_id IS NULL OR outlet_id NOT IN (SELECT id FROM outlets)');
        const orphanCats = await pool.query('SELECT COUNT(*) FROM stock_categories WHERE outlet_id IS NULL OR outlet_id NOT IN (SELECT id FROM outlets)');
        console.log(`   Orphan items (wrong outlet): ${orphanItems.rows[0].count}`);
        console.log(`   Orphan categories (wrong outlet): ${orphanCats.rows[0].count}`);

        // 6. Check staff (JWT claims use outletId from staff)
        console.log('\n👤 STAFF (for JWT claims):');
        const staff = await pool.query('SELECT id, name, role, outlet_id FROM staff LIMIT 5');
        staff.rows.forEach(s => console.log(`   - ${s.name} (${s.role}, outlet: ${s.outlet_id?.slice(0, 8)}...)`));

        console.log('\n' + '='.repeat(50));
        console.log('✅ Diagnostic complete.');

    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        await pool.end();
    }
}

diagnose();
