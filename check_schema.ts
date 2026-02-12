
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
  console.log('Checking product_stations...');
  const { data, error } = await supabase.from('product_stations').select('*').limit(1);
  
  if (error) {
    console.error('Error fetching product_stations:', error.message);
    if (error.code === '42P01') {
      console.log('-> Table probably does not exist.');
    }
  } else {
    console.log('-> Table product_stations EXISTS.');
    console.log('Sample data:', data);
  }

  console.log('\nChecking categories.kitchen_station_id column...');
  const { data: catData, error: catError } = await supabase.from('categories').select('id, name, kitchen_station_id').limit(1);
    if (catError) {
    console.error('Error fetching categories:', catError.message);
  } else {
    console.log('-> Column kitchen_station_id in categories access successful.');
    console.log('Sample category:', catData);
  }
}

check();
