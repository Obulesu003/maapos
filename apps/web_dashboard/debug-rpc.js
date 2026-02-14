
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = "https://nmncckfvrmqraupkfqgm.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5tbmNja2Z2cm1xcmF1cGtmcWdtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk3MDMzNDgsImV4cCI6MjA4NTI3OTM0OH0.FgfVldC3QK6dy6aIc9UoyY_Imh0F5306MM4xJmnfm78";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function testRpc() {
  console.log('Testing create_order_v2 RPC...');
  
  const payload = {
    p_outlet_id: '11111111-1111-1111-1111-111111111111', // Dummy UUID
    p_staff_id: '11111111-1111-1111-1111-111111111111',
    p_order_type: 'dine_in',
    p_subtotal: 100,
    p_tax: 0,
    p_total: 100,
    p_payment_method: 'cash',
    p_items: [],
    p_payment_status: 'completed'
  };

  const { data, error } = await supabase.rpc('create_order_v2', payload);

  if (error) {
    console.error('❌ RPC Failed:', JSON.stringify(error, null, 2));
    
    if (error.code === '42883') {
       console.error('👉 Function does not exist or arguments do not match.');
    }
    if (error.code === '42501') {
       console.error('👉 Permission Denied (Row Level Security or GRANT issue).');
    }
  } else {
    console.log('✅ RPC Success:', data);
  }
}

testRpc();
