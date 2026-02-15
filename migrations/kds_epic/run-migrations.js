#!/usr/bin/env node

/**
 * KDS Epic Migrations Runner
 * Automatically runs all migrations in order against your Supabase database
 */

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// ANSI color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

// Load environment variables from .env.local
function loadEnv() {
  const envPath = path.join(__dirname, '../../../apps/web_dashboard/.env.local');

  if (!fs.existsSync(envPath)) {
    console.error(`${colors.red}❌ Error: .env.local not found at ${envPath}${colors.reset}`);
    console.log('\nPlease create .env.local with:');
    console.log('NEXT_PUBLIC_SUPABASE_URL=your_supabase_url');
    console.log('NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key');
    process.exit(1);
  }

  const envContent = fs.readFileSync(envPath, 'utf-8');
  const envVars = {};

  envContent.split('\n').forEach(line => {
    const match = line.match(/^([^=]+)=(.*)$/);
    if (match) {
      const key = match[1].trim();
      const value = match[2].trim().replace(/^["']|["']$/g, '');
      envVars[key] = value;
    }
  });

  return envVars;
}

// Migration files in order
const MIGRATIONS = [
  '01_multi_tenancy.sql',
  '02_recall_system.sql',
  '03_timer_priority.sql',
  '04_batch_operations.sql',
  '05_analytics.sql',
  '06_alert_system.sql',
  '07_prep_predictions.sql',
  '08_staff_management.sql',
];

async function runMigration(supabase, filePath, fileName) {
  console.log(`\n${colors.cyan}▶ Running: ${fileName}${colors.reset}`);

  try {
    // Read migration file
    const sql = fs.readFileSync(filePath, 'utf-8');

    // Remove rollback comments section (everything after the rollback marker)
    const cleanSql = sql.split('/*')[0].trim();

    if (!cleanSql) {
      console.log(`${colors.yellow}⚠ Skipping empty migration${colors.reset}`);
      return { success: true, skipped: true };
    }

    // Execute migration using Supabase RPC
    const { data, error } = await supabase.rpc('exec_sql', { sql_query: cleanSql }).catch(async (err) => {
      // If exec_sql RPC doesn't exist, try direct query
      return await supabase.from('_migrations').insert({
        name: fileName,
        executed_at: new Date().toISOString()
      }).then(() => {
        // Use postgres connection to execute
        console.log(`${colors.yellow}⚠ Direct SQL execution not available via Supabase JS client${colors.reset}`);
        console.log(`${colors.yellow}  Please run this migration manually in Supabase SQL Editor${colors.reset}`);
        return { needsManual: true };
      });
    });

    if (error) {
      throw error;
    }

    if (data?.needsManual) {
      return { success: false, needsManual: true };
    }

    console.log(`${colors.green}✓ Migration completed successfully${colors.reset}`);
    return { success: true };

  } catch (error) {
    console.error(`${colors.red}✗ Migration failed:${colors.reset}`, error.message);
    return { success: false, error: error.message };
  }
}

async function main() {
  console.log(`${colors.blue}
╔════════════════════════════════════════════════╗
║   KDS Epic Migrations Runner                  ║
║   Running ${MIGRATIONS.length} migrations in order              ║
╚════════════════════════════════════════════════╝
${colors.reset}`);

  // Load environment
  const env = loadEnv();
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error(`${colors.red}❌ Missing Supabase credentials in .env.local${colors.reset}`);
    process.exit(1);
  }

  console.log(`${colors.cyan}📡 Connecting to Supabase...${colors.reset}`);
  console.log(`   URL: ${supabaseUrl}`);

  // Create Supabase client
  const supabase = createClient(supabaseUrl, supabaseKey);

  // Test connection
  try {
    const { data, error } = await supabase.from('outlets').select('id').limit(1);
    if (error) throw error;
    console.log(`${colors.green}✓ Connected successfully${colors.reset}`);
  } catch (error) {
    console.error(`${colors.red}✗ Connection failed:${colors.reset}`, error.message);
    process.exit(1);
  }

  // Run migrations
  const results = [];
  let needsManual = false;

  for (const fileName of MIGRATIONS) {
    const filePath = path.join(__dirname, fileName);

    if (!fs.existsSync(filePath)) {
      console.error(`${colors.red}✗ Migration file not found: ${fileName}${colors.reset}`);
      results.push({ fileName, success: false, error: 'File not found' });
      continue;
    }

    const result = await runMigration(supabase, filePath, fileName);
    results.push({ fileName, ...result });

    if (result.needsManual) {
      needsManual = true;
      break;
    }

    if (!result.success && !result.skipped) {
      console.error(`${colors.red}\n❌ Migration failed. Stopping execution.${colors.reset}`);
      break;
    }

    // Small delay between migrations
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  // Summary
  console.log(`\n${colors.blue}╔════════════════════════════════════════════════╗`);
  console.log(`║   Migration Summary                            ║`);
  console.log(`╚════════════════════════════════════════════════╝${colors.reset}\n`);

  const successful = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success && !r.skipped).length;
  const skipped = results.filter(r => r.skipped).length;

  results.forEach(result => {
    const icon = result.success ? `${colors.green}✓${colors.reset}` :
                 result.skipped ? `${colors.yellow}⊘${colors.reset}` :
                 `${colors.red}✗${colors.reset}`;
    console.log(`${icon} ${result.fileName}`);
    if (result.error) {
      console.log(`  ${colors.red}Error: ${result.error}${colors.reset}`);
    }
  });

  console.log(`\n${colors.cyan}Results:${colors.reset}`);
  console.log(`  ${colors.green}✓ Successful: ${successful}${colors.reset}`);
  if (failed > 0) console.log(`  ${colors.red}✗ Failed: ${failed}${colors.reset}`);
  if (skipped > 0) console.log(`  ${colors.yellow}⊘ Skipped: ${skipped}${colors.reset}`);

  if (needsManual) {
    console.log(`\n${colors.yellow}⚠ Manual Migration Required${colors.reset}`);
    console.log(`\nThe Supabase JS client cannot execute raw SQL directly.`);
    console.log(`Please run the migrations manually using one of these methods:\n`);
    console.log(`${colors.cyan}Method 1: Supabase Dashboard${colors.reset}`);
    console.log(`  1. Go to: https://app.supabase.com/project/_/sql`);
    console.log(`  2. Copy each migration file content`);
    console.log(`  3. Paste and run in SQL Editor\n`);
    console.log(`${colors.cyan}Method 2: Use the generated SQL file${colors.reset}`);
    console.log(`  A combined SQL file will be created: all-migrations.sql`);
    console.log(`  Run it in Supabase SQL Editor\n`);

    // Create combined SQL file
    createCombinedMigrationFile();
  } else if (failed === 0) {
    console.log(`\n${colors.green}🎉 All migrations completed successfully!${colors.reset}`);
    console.log(`\nYour database is now ready with all KDS epic features.`);
  }

  process.exit(failed > 0 ? 1 : 0);
}

function createCombinedMigrationFile() {
  console.log(`\n${colors.cyan}Creating combined migration file...${colors.reset}`);

  let combinedSql = `-- KDS Epic - All Migrations Combined
-- Generated: ${new Date().toISOString()}
-- Run this file in Supabase SQL Editor

`;

  MIGRATIONS.forEach((fileName, index) => {
    const filePath = path.join(__dirname, fileName);
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8');
      // Remove rollback sections
      const cleanContent = content.split('/*')[0].trim();

      combinedSql += `
-- ============================================================
-- Migration ${index + 1}: ${fileName}
-- ============================================================

${cleanContent}

`;
    }
  });

  const outputPath = path.join(__dirname, 'all-migrations.sql');
  fs.writeFileSync(outputPath, combinedSql, 'utf-8');

  console.log(`${colors.green}✓ Created: ${outputPath}${colors.reset}`);
  console.log(`  You can run this file in Supabase SQL Editor`);
}

// Run main function
main().catch(error => {
  console.error(`${colors.red}Fatal error:${colors.reset}`, error);
  process.exit(1);
});
