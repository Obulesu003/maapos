
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

const projectRef = 'nmncckfvrmqraupkfqgm';
const password = 'P7ZpLV%8ge/K-mu';
const host = 'aws-0-ap-south-1.pooler.supabase.com';

const client = new Client({
    user: `postgres.${projectRef}`,
    password: password,
    host: host,
    port: 5432, // Session Mode
    database: 'postgres',
    ssl: { rejectUnauthorized: false }
});

async function runMigration() {
    try {
        console.log(`Connecting to Supabase (${host}:5432)...`);
        await client.connect();
        console.log('Connected!');

        const schemaSql = fs.readFileSync(path.join(__dirname, '../supabase_schema.sql'), 'utf8');
        console.log('Running Schema...');
        await client.query(schemaSql);
        console.log('Schema Applied.');

        const seedSql = fs.readFileSync(path.join(__dirname, '../supabase_seed.sql'), 'utf8');
        console.log('Running Seed...');
        await client.query(seedSql);
        console.log('Seed Applied.');

    } catch (err) {
        console.error('Migration Failed:', err);
    } finally {
        await client.end();
    }
}

runMigration();
