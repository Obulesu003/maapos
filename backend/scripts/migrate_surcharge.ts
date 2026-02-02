
import 'dotenv/config';
import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function runMigration() {
    try {
        const client = await pool.connect();
        try {
            const sql = fs.readFileSync(path.join(__dirname, '../../migrations/add_night_surcharge.sql'), 'utf8');
            console.log('Running migration...');
            await client.query(sql);
            console.log('✅ Migration successful: night_surcharge_rs added to products.');
        } finally {
            client.release();
        }
    } catch (e) {
        console.error('❌ Migration failed:', e);
    } finally {
        pool.end();
    }
}

runMigration();
