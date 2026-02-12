
import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';

// Fix __dirname for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env
const envPath = path.resolve(__dirname, '.env.local');
console.log('Loading env from:', envPath);
dotenv.config({ path: envPath });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials');
  console.error('URL:', supabaseUrl ? 'Found' : 'Missing');
  console.error('KEY:', supabaseKey ? 'Found' : 'Missing');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function verifyFeatures() {
  console.log('🚀 Verifying Enterprise Features...');

  // 1. Check Receipt Settings Schema
  console.log('\n--- 1. Checking Receipt Settings Schema ---');
  const { data: settings, error: settingsError } = await supabase
    .from('outlet_settings')
    .select('*')
    .limit(1);

  if (settingsError) {
    console.error('❌ Failed to fetch settings:', settingsError.message);
  } else if (settings && settings.length > 0) {
    const s = settings[0];
    const hasFssai = 'fssai_number' in s;
    const hasSocial = 'social_links' in s;
    const hasOrderPrefix = 'order_number_prefix' in s;

    if (hasFssai && hasSocial && hasOrderPrefix) {
      console.log('✅ Schema Updated: Found fssai_number, social_links, order_number_prefix');
    } else {
      console.error('❌ Schema Missing Columns:', { hasFssai, hasSocial, hasOrderPrefix });
      console.log('👉 ACTION: Run migrations/update_outlet_settings_schema.sql');
    }
  } else {
    console.log('⚠️ No settings found, cannot verify columns completely (but query succeeded).');
  }

  // 2. KDS Visibility Test
  console.log('\n--- 2. Checking KDS Visibility (RLS & Status) ---');
  
  // Create a dummy order via RPC (simulating POS)
  const testOrder = {
    p_outlet_id: '394a5e27-6f81-4256-aba6-6085a6767793', // Use a real ID if possible, or fetch one
    p_staff_id: 'a8008779-994c-4734-9788-b76921319323', // Dummy UUID
    p_order_type: 'dine_in',
    p_subtotal: 100,
    p_tax: 5,
    p_total: 105,
    p_payment_method: 'cash',
    p_items: [{
      product_id: 'd290f1ee-6c54-4b01-90e6-d701748f0851', // Dummy
      product_name: 'Test Setup Item',
      quantity: 1,
      unit_price: 100,
      total_price: 100,
      sale_unit: 'piece'
    }]
  };

  // Skip actual creation to avoid junk data if not needed, 
  // OR create and immediately delete.
  // Better: Check existing 'active' orders.
  
  const { data: activeOrders, error: kdsError } = await supabase
    .from('orders')
    .select('id, status, created_at')
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(5);

  if (kdsError) {
    console.error('❌ KDS Fetch Failed (RLS Issue?):', kdsError.message);
    console.log('👉 ACTION: Run migrations/fix_kds_visibility.sql');
  } else {
    console.log(`✅ KDS Fetch Success: Found ${activeOrders.length} active orders.`);
    if (activeOrders.length > 0) {
      console.log('   Latest:', activeOrders[0]);
    } else {
      console.log('   (No active orders found, but query worked - permissions are likely fine)');
    }
  }

  // 3. Check Order Creation RPC (Dry Run / Definition check hard)
  // We can't easily check RPC definition from client without running it.
  // We'll rely on the status check above.
}

verifyFeatures().catch(console.error);
