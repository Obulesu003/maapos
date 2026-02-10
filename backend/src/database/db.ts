/**
 * Drizzle ORM Database Client
 * Type-safe PostgreSQL Connection
 */

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

// Create connection pool (reuse existing config)
import { parse } from 'pg-connection-string';

// Validate required env vars at startup
const requiredEnvVars = ['DATABASE_URL'];
const isProduction = process.env.NODE_ENV === 'production';

if (isProduction) {
  const missing = requiredEnvVars.filter(v => !process.env[v]);
  if (missing.length > 0 && !process.env.POSTGRES_HOST) {
    console.error(`Missing required environment variables: ${missing.join(', ')}`);
    console.error('Either DATABASE_URL or POSTGRES_HOST/USER/PASSWORD/DATABASE must be set.');
    process.exit(1);
  }
}

const config = process.env.DATABASE_URL
  ? parse(process.env.DATABASE_URL)
  : {
    host: process.env.POSTGRES_HOST,
    port: process.env.POSTGRES_PORT,
    user: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    database: process.env.POSTGRES_DATABASE,
    ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: true } : false
  };

const pool = new Pool({
  host: config.host || 'maapos.postgres.database.azure.com',
  port: parseInt(String(config.port) || '5432'),
  user: config.user || 'maapos',
  password: config.password,
  database: config.database || 'maapos_production',
  ssl: { rejectUnauthorized: true },
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

// Connection validation with retry logic
async function validateConnection(retries = 3, delay = 2000): Promise<void> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const client = await pool.connect();
      await client.query('SELECT 1');
      client.release();
      console.log('[DB] Connection validated successfully');
      return;
    } catch (error) {
      console.error(`[DB] Connection attempt ${attempt}/${retries} failed:`, error);
      if (attempt < retries) {
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  console.error('[DB] All connection attempts failed. Server will start but database may be unavailable.');
}

// Run validation on startup (non-blocking)
validateConnection();

pool.on('error', (err) => {
  console.error('[DB] Unexpected pool error:', err);
});

// Create Drizzle instance with schema
export const db = drizzle(pool, { schema });

// Re-export schema for convenience
export * from './schema';
