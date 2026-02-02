const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

// Configuration from .env.production
const config = {
  host: 'maapos.postgres.database.azure.com',
  port: 5432,
  user: 'maapos',
  password: '@ccesseR831', // Extracted from .env.production
  database: 'maapos_production',
  ssl: {
    rejectUnauthorized: true,
  }
};

async function migrate() {
  console.log('🚀 Starting Database Migration...');
  console.log(`Connecting to ${config.host}...`);

  const client = new Client(config);

  try {
    await client.connect();
    console.log('✅ Connected to Azure PostgreSQL');

    // Read schema file
    const schemaPath = path.join(__dirname, '../src/database/schema.sql');
    console.log(`Reading schema from ${schemaPath}...`);
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');

    // Split into statements (basic split by ;)
    // Note: This is a simple splitter, complex PL/pgSQL might need better handling
    // bit since our schema is standard SQL, this might work if we execute mostly DDLs.
    // Actually, sending the whole block often works for pg driver too.
    
    console.log('Executing schema...');
    await client.query(schemaSql);
    
    console.log('✅ Schema executed successfully!');
    
  } catch (err) {
    console.error('❌ Migration Failed:', err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

migrate();
