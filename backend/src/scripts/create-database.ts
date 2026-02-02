const { Client } = require('pg');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../../.env.production') });

const config = {
  host: process.env.POSTGRES_HOST,
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: 'postgres', // Connect to default DB to create new one
  port: 5432,
  ssl: { rejectUnauthorized: true },
};

async function createDb() {
  const client = new Client(config);
  try {
    await client.connect();
    console.log('Connected to postgres. Checking maapos_production...');
    
    const res = await client.query("SELECT 1 FROM pg_database WHERE datname = 'maapos_production'");
    if (res.rowCount === 0) {
      console.log('Database missing. Creating maapos_production...');
      await client.query('CREATE DATABASE maapos_production');
      console.log('✅ Database created!');
    } else {
        console.log('✅ Database already exists.');
    }
  } catch (e) {
    console.error('❌ Failed to create DB:', e);
  } finally {
    await client.end();
  }
}

createDb();
