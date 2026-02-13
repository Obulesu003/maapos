
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// 1. Load Environment Variables
function loadEnv() {
  try {
    const envPath = path.resolve(__dirname, '.env.local');
    const envFile = fs.readFileSync(envPath, 'utf8');
    const env = {};
    envFile.split('\n').forEach(line => {
      const parts = line.split('=');
      if (parts.length >= 2) {
        const key = parts[0].trim();
        const value = parts.slice(1).join('=').trim().replace(/['"]/g, ''); // Remove quotes
        env[key] = value;
      }
    });
    return env;
  } catch (e) {
    console.error('❌ Could not read .env.local');
    return {};
  }
}

const env = loadEnv();
const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = env.NEXT_PUBLIC_SUPABASE_ANON_KEY; // Or Service Role if available, checking Anon first

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('❌ Missing credentials in .env.local');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// 2. Configuration
const BATCH_SIZE = 50; // Total orders to create
const ITEMS_PER_ORDER = 3;

// 3. Generators
const PRODUCTS = [
  { name: 'Burger', station: 'Grill' },
  { name: 'Fries', station: 'Fryer' },
  { name: 'Salad', station: 'Pantry' },
  { name: 'Soda', station: 'Drinks' },
  { name: 'Steak', station: 'Grill' },
];

function getRandomProduct() {
  return PRODUCTS[Math.floor(Math.random() * PRODUCTS.length)];
}

// 4. Main Loop
async function runLoadTest() {
  console.log(`🚀 Starting Load Test via RPC: Generating ${BATCH_SIZE} orders...`);
  console.log(`Target: ${SUPABASE_URL}`);
  
  const startTime = Date.now();

  for (let i = 0; i < BATCH_SIZE; i++) {
    // Construct Payload for RPC
    const orderNumber = `STRESS-${Math.floor(Math.random() * 10000)}`;
    const tableNumber = `T-${Math.floor(Math.random() * 20)}`;
    const items = [];
    
    for (let j = 0; j < ITEMS_PER_ORDER; j++) {
      const prod = getRandomProduct();
      items.push({
        quantity: 1,
        station: prod.station,
        notes: j === 0 ? 'Stress Test Item' : null 
      });
    }

    // Call RPC
    const { error: rpcError } = await supabase.rpc('generate_load_test_order', {
        p_order_number: orderNumber,
        p_table_number: tableNumber,
        p_items: items
    });
      
    if (rpcError) {
       console.error(`⚠️ Failed to create order ${i}:`, JSON.stringify(rpcError, null, 2));
    } else {
       process.stdout.write('.');
    }
  }

  const duration = (Date.now() - startTime) / 1000;
  console.log(`\n\n✅ Load Test Complete`);
  console.log(`Time: ${duration.toFixed(2)}s`);
  console.log(`Throughput: ${(BATCH_SIZE / duration).toFixed(2)} orders/sec`);
  console.log(`\n👉 Check your KDS Screen. It should handle these ${BATCH_SIZE} new orders smoothly.`);
}

runLoadTest();
