import type { Config } from 'drizzle-kit';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load Environment Variables (prioritize production)
dotenv.config({ path: path.join(__dirname, '.env.production') });
dotenv.config(); // Fallback

export default {
  schema: './src/database/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    host: process.env.POSTGRES_HOST || 'maapos.postgres.database.azure.com',
    port: parseInt(process.env.POSTGRES_PORT || '5432'),
    user: process.env.POSTGRES_USER || 'maapos',
    password: process.env.POSTGRES_PASSWORD || '',
    database: process.env.POSTGRES_DATABASE || 'maapos_production',
    ssl: true,
  },
} satisfies Config;
