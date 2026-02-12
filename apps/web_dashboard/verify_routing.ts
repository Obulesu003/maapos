
import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

// Load env
const envPath = path.resolve(__dirname, '.env.local');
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
  const { data: categories } = await supabase.from('categories').select('name, k_station:kitchen_stations(name)');
  // Note: categories might not have kitchen_stations relation if not set up in previous steps. 
  // Let's use kitchen_station_id directly first
  
  const { data: catsRaw } = await supabase.from('categories').select('name, kitchen_station_id');
  const routedAcc = catsRaw?.filter((c: any) => c.kitchen_station_id).length || 0;
  console.log(`Categories with default station: ${routedAcc} / ${catsRaw?.length}`);

  // 3. Fetch Product Overrides
  const { data: overrides } = await supabase.from('product_stations').select('product_id, station_id');
  console.log(`Product Overrides count: ${overrides?.length || 0}`);

  // 4. Simulate Routing for a few products
  const { data: products } = await supabase
    .from('products')
    .select(`
      id, 
      name, 
      kitchen_station, 
      categories(name, kitchen_station_id)
    `)
    .limit(10);
    
  // Fetch override map manually
  const { data: pStations } = await supabase
    .from('product_stations')
    .select('product_id, kitchen_stations(name)');
    
  const overrideMap: Record<string, string> = {};
  pStations?.forEach((p: any) => {
    if (p.kitchen_stations?.name) overrideMap[p.product_id] = p.kitchen_stations.name;
    // Handle array if multiple stations
  });

  // Fetch station map for categories
  const { data: stationList } = await supabase.from('kitchen_stations').select('id, name');
  const stationNameMap: Record<string, string> = {};
  stationList?.forEach((s: any) => stationNameMap[s.id] = s.name);

  console.log('\n--- Sample Routing Logic check ---');
  products?.slice(0, 10).forEach((p: any) => {
    const catStationId = p.categories?.kitchen_station_id;
    const catStationName = catStationId ? stationNameMap[catStationId] : null;
    
    const overrideStation = overrideMap[p.id];
    const legacyStation = p.kitchen_station;
    
    const finalStation = overrideStation || catStationName || legacyStation || 'None';
    const source = overrideStation ? 'Override' : catStationName ? 'Category' : legacyStation ? 'Legacy' :(legacyStation ? 'Legacy (Fallback)' : 'None');
    
    console.log(`${p.name.padEnd(30)} -> ${finalStation.padEnd(10)} [${source}]`);
  });
}

main();
