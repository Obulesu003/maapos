/**
 * Drizzle ORM Database Client
 * Type-safe PostgreSQL Connection
 */

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

// Create connection pool (reuse existing config)
import { parse } from 'pg-connection-string';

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
  ssl: { rejectUnauthorized: false },
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

// Create Drizzle instance with schema
export const db = drizzle(pool, { schema });

// Re-export schema for convenience
export * from './schema';
