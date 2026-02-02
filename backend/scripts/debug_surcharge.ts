
import 'dotenv/config';
import { Pool } from 'pg';

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function checkSurcharge() {
    try {
        const client = await pool.connect();
        const res = await client.query("SELECT id, name, price, night_surcharge_rs FROM products WHERE name ILIKE '%Classic Regular%'");
        console.log('Product Check:', res.rows);
        client.release();
    } catch (e) {
        console.error(e);
    } finally {
        pool.end();
    }
}

checkSurcharge();
