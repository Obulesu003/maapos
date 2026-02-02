/**
 * Update Product Images (Deep Dive V6 - Dual Table & Typo Fix)
 * Run with: npx ts-node scripts/update_product_images.ts
 */

import 'dotenv/config';
import { Pool } from 'pg';

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
    console.error('❌ DATABASE_URL not set in backend/.env');
    process.exit(1);
}

const pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

// Helper to run same query on both tables
const generateUpdates = (table: string) => [
    // 1. ITC CLASSIC
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/e/e8/Classic_Double_Burst.jpg' WHERE name ILIKE '%Double Burst%' OR name ILIKE '%Classic Double%';`,
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/2/23/A_lit_Classic_Ice_Burst_Cigarette_in_an_ashtray_next_to_the_Pack.jpg' WHERE (name ILIKE '%Ice Burst%' OR name ILIKE '%Classic Ice%' OR name ILIKE '%Iceburst%') AND name NOT ILIKE '%Double%';`,
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/e/ec/Classic_Verve.jpg' WHERE name ILIKE '%Verve%';`,
    // Broad match for Classic Regular, catching distinct "Classic" entries that aren't the special variants
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1a/Classic_packs.jpg/800px-Classic_packs.jpg' WHERE (name ILIKE '%Classic%' OR name ILIKE '%Wills Classic%') AND name NOT ILIKE '%Ice%' AND name NOT ILIKE '%Burst%' AND name NOT ILIKE '%Verve%' AND name NOT ILIKE '%Double%';`,

    // 2. MARLBORO (Handling "Marlbaro" typo)
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/c/c4/Marlboro_Edge.jpg' WHERE name ILIKE '%Edge%';`,
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/e/e6/Cigarette_-_Malboro_Advance.jpg' WHERE name ILIKE '%Advance%';`,
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f4/Pack_of_Marlboro_Gold_Soft_Pack.jpg/600px-Pack_of_Marlboro_Gold_Soft_Pack.jpg' WHERE name ILIKE '%Marlb%Gold%' OR name ILIKE '%Marlb%Light%' OR name ILIKE '%Marlb%Fine%';`,
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/e/e2/Djarum_black_clove_cigarettes.jpg' WHERE name ILIKE '%Marlb%Clove%' OR name ILIKE '%Black%' OR name ILIKE '%Fuse%' OR name ILIKE '%Double Mix%';`,
    // Broad catch-all for Marlboro Regular
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b7/Marlboro_pack.JPG/640px-Marlboro_pack.JPG' WHERE (name ILIKE '%Marlb%' OR name ILIKE '%Red%') AND name NOT ILIKE '%Advance%' AND name NOT ILIKE '%Gold%' AND name NOT ILIKE '%Light%' AND name NOT ILIKE '%Edge%' AND name NOT ILIKE '%Fuse%' AND name NOT ILIKE '%Black%' AND name NOT ILIKE '%Clove%';`,

    // 3. GOLD FLAKE
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/c/c5/Gold_flake_superster_cigarette.jpg' WHERE name ILIKE '%Super Star%' OR name ILIKE '%Superstar%';`,
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/46/Vintage_Gold_Flake_Pack.jpg/800px-Vintage_Gold_Flake_Pack.jpg' WHERE name ILIKE '%Small%' OR name ILIKE '%Honeydew%' OR name ILIKE '%Capstan%';`,
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/b/b3/Back_of_the_box_of_gold_klake_kings.jpg' WHERE (name ILIKE '%Gold Flake%' OR name ILIKE '%Kings%') AND name NOT ILIKE '%Small%' AND name NOT ILIKE '%Super%' AND name NOT ILIKE '%Honeydew%';`,

    // 4. DUNHILL
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/3/36/Dunhill_SWITCH.jpg' WHERE name ILIKE '%Switch%' OR name ILIKE '%Capsule%';`,
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/0/07/Dunhill_Fine_Cut.JPG' WHERE name ILIKE '%Dunhill Blue%' OR name ILIKE '%Fine Cut%' OR name ILIKE '%Nanocut%' OR name ILIKE '%Silver%';`,
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/9/90/Dunhill.jpg' WHERE name ILIKE '%Dunhill%' AND name NOT ILIKE '%Switch%' AND name NOT ILIKE '%Blue%' AND name NOT ILIKE '%Fine%';`,

    // 5. CAMEL
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/9/92/Camel_Crush_Menthol_cigarette_pack_from_US_duty-free_shop_%282023%29.jpg' WHERE name ILIKE '%Crush%' OR name ILIKE '%Activate%' OR name ILIKE '%Menthol%';`,
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1d/Camel_blue_cigarettes_%28China%29.jpg/600px-Camel_blue_cigarettes_%28China%29.jpg' WHERE name ILIKE '%Camel Blue%' OR name ILIKE '%Camel Light%';`,
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/42/Camel_Cigarettes.jpg/800px-Camel_Cigarettes.jpg' WHERE name ILIKE '%Camel%' AND name NOT ILIKE '%Blue%' AND name NOT ILIKE '%Crush%' AND name NOT ILIKE '%Light%';`,

    // 6. OTHERS
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/86/State_Express_555_cigarettes_tin.JPG/800px-State_Express_555_cigarettes_tin.JPG' WHERE name ILIKE '%555%' OR name ILIKE '%State Express%';`,
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/e/ea/Rothmans_Cigarettes.jpg' WHERE name ILIKE '%Rothmans%';`,
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/e/ea/Benson_and_Hedges_cigarette_tin.JPG' WHERE name ILIKE '%Benson%' OR name ILIKE '%Hedges%';`,
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/4/4c/Package_of_20_Players_Navy_Cut_Cigarettes.JPG' WHERE name ILIKE '%Navy Cut%' OR name ILIKE '%Players%';`,
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/8/87/Gudang_Garam_Signature.png' WHERE name ILIKE '%Gudang%' OR name ILIKE '%Garam%';`,
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/e/e2/Djarum_black_clove_cigarettes.jpg' WHERE name ILIKE '%Djarum%' OR name ILIKE '%Black%' OR name ILIKE '%Krete%';`,
    `UPDATE ${table} SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/86/Cigarettes_in_a_cigarette_packet_%28close-up%29.JPG/800px-Cigarettes_in_a_cigarette_packet_%28close-up%29.JPG' WHERE name ILIKE '%Esse%' OR name ILIKE '%Mond%' OR name ILIKE '%Slim%';`,

    // 7. GENERIC FALLBACK (only for products, stock_items don't have category_id)
    // This query is handled separately below to avoid applying category_id logic to stock_items
];

async function updateImages() {
    console.log('🚀 Running DUAL TABLE Update (Products + StockItems)...');
    try {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const tables = ['products', 'stock_items'];
            let totalUpdated = 0;

            for (const table of tables) {
                console.log(`\n📋 Updating table: ${table}`);
                const queries = generateUpdates(table);

                for (const query of queries) {
                    const label = query.split('WHERE')[1].substring(0, 40) + '...';
                    try {
                        const res = await client.query(query);
                        if (res.rowCount > 0) {
                            console.log(`   ✅ Matched ${res.rowCount}: ${label}`);
                            totalUpdated += res.rowCount;
                        }
                    } catch (e) {
                        console.error(`   ❌ Error running query for ${table}: ${label}`, e);
                    }
                }

                // Handle the generic fallback query separately for 'products' table
                if (table === 'products') {
                    const genericFallbackQuery = `UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c7/Blank_cigarette_packet_with_logo_removed_and_cigarettes_sticking_out.JPG/800px-Blank_cigarette_packet_with_logo_removed_and_cigarettes_sticking_out.JPG' WHERE (category_id IN (SELECT id FROM stock_categories WHERE name ILIKE '%Cigarette%') OR name ILIKE '%Cigarette%' OR name ILIKE '%Tobacco%') AND (image_url IS NULL OR image_url ILIKE '%broken%' OR image_url = '');`;
                    const label = genericFallbackQuery.split('WHERE')[1].substring(0, 40) + '...';
                    try {
                        const res = await client.query(genericFallbackQuery);
                        if (res.rowCount > 0) {
                            console.log(`   ✅ Matched ${res.rowCount}: ${label} (Generic Fallback for Products)`);
                            totalUpdated += res.rowCount;
                        }
                    } catch (e) {
                        console.error(`   ❌ Error running generic fallback query for products: ${label}`, e);
                    }
                }
            }

            // Cleanup blank/broken image URLs for both tables
            for (const table of tables) {
                try {
                    const res = await client.query(`UPDATE ${table} SET image_url = NULL WHERE image_url ILIKE '%broken%' OR image_url = ''`);
                    if (res.rowCount > 0) {
                        console.log(`\n🧹 Cleaned up ${res.rowCount} broken/blank image_urls in ${table}.`);
                    }
                } catch (e) {
                    console.error(`   ❌ Error cleaning up broken/blank image_urls in ${table}.`, e);
                }
            }

            await client.query('COMMIT');
            console.log(`\n🎉 All updates committed successfully! Total Rows Updated: ${totalUpdated}`);
        } catch (e) {
            await client.query('ROLLBACK');
            console.error('❌ Transaction failed, rolled back.', e);
        } finally {
            client.release();
        }
    } catch (error) {
        console.error('❌ Connection error:', error);
    } finally {
        await pool.end();
    }
}

updateImages();
