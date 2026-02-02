
import 'dotenv/config';
import { Pool } from 'pg';

const DATABASE_URL = process.env.DATABASE_URL;

const pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function listProducts() {
    try {
        const client = await pool.connect();
        try {
            console.log('🔍 Checking `products` table...');
            const res = await client.query('SELECT id, name, category_id, image_url FROM products LIMIT 50');
            console.log(`📊 Found ${res.rowCount} products:`);
            res.rows.forEach(r => {
                console.log(`- [${r.name}] (Img: ${r.image_url})`);
            });

            console.log('\n🔍 Checking `stock_items` table...');
            const resStock = await client.query('SELECT id, name, image_url FROM stock_items LIMIT 20');
            console.log(`📊 Found ${resStock.rowCount} stock items:`);
            resStock.rows.forEach(r => {
                console.log(`- [${r.name}] (Img: ${r.image_url})`);
            });

        } finally {
            client.release();
        }
    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        await pool.end();
    }
}

listProducts();
