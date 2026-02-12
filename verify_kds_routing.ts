
import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

// Load env
const envPath = path.resolve(__dirname, 'apps/web_dashboard/.env.local');
console.log('Loading env from:', envPath);
let env: Record<string, string> = {};
try {
  const envContent = fs.readFileSync(envPath, 'utf-8');
  envContent.split('\n').forEach(line => {
    const parts = line.split('=');
    if (parts.length >= 2) {
      const key = parts[0].trim();
      const val = parts.slice(1).join('=').trim().replace(/^"|"$/g, '');
      env[key] = val;
    }
  });
} catch (e) {
  console.error('Failed to load .env.local', e);
  process.exit(1);
}

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function main() {
  console.log('--- Verifying KDS Routing Data ---');

  // 1. Fetch Stations
  const { data: stations } = await supabase.from('kitchen_stations').select('*');
  console.log(`Found ${stations?.length || 0} stations:`, stations?.map((s: any) => s.name).join(', '));

  // 2. Fetch Categories with defaults
  const { data: categories } = await supabase.from('categories').select('name, kitchen_station_id');
  const routedAcc = categories?.filter((c: any) => c.kitchen_station_id).length || 0;
  console.log(`Categories with default station: ${routedAcc} / ${categories?.length}`);

  // 3. Fetch Product Overrides
  const { data: overrides } = await supabase.from('product_stations').select('*');
  console.log(`Product Overrides count: ${overrides?.length || 0}`);

  // 4. Simulate Routing for a few products
  const { data: products } = await supabase
    .from('products')
    .select(`
      id, 
      name, 
      kitchen_station, 
      categories(name, kitchen_station_id, kitchen_stations(name))
    `)
    .limit(10);
    
  // Fetch override map manually as join might be complex in one go if types disjoint
  const { data: pStations } = await supabase
    .from('product_stations')
    .select('product_id, kitchen_stations(name)');
    
  const overrideMap: Record<string, string> = {};
  pStations?.forEach((p: any) => {
    if (p.kitchen_stations?.name) overrideMap[p.product_id] = p.kitchen_stations.name;
  });

  console.log('\n--- Sample Routing Logic check ---');
  products?.forEach((p: any) => {
    const categoryStation = p.categories?.kitchen_stations?.name;
    const overrideStation = overrideMap[p.id];
    const legacyStation = p.kitchen_station;
    
    const finalStation = overrideStation || categoryStation || legacyStation || 'None';
    const source = overrideStation ? 'Override' : categoryStation ? 'Category' : legacyStation ? 'Legacy' : 'None';
    
    console.log(`[${p.name.padEnd(20)}] -> ${finalStation} (${source})`);
  });
}

main();
