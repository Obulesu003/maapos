// Quick KDS debug script — run with: node test_kds.mjs
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://nmncckfvrmqraupkfqgm.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5tbmNja2Z2cm1xcmF1cGtmcWdtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk3MDMzNDgsImV4cCI6MjA4NTI3OTM0OH0.FgfVldC3QK6dy6aIc9UoyY_Imh0F5306MM4xJmnfm78'
);

async function test() {
  console.log('=== TEST 1: Fetch active orders ===');
  const { data: orders, error: e1 } = await supabase
    .from('orders')
    .select('id, order_number, status, order_items(*)')
    .in('status', ['active', 'ready'])
    .order('created_at', { ascending: true });

  if (e1) { console.error('FETCH ERROR:', e1); return; }
  console.log('Active orders:', orders?.length ?? 0);

  if (!orders || orders.length === 0) {
    console.log('No active orders to test bump. Place an order first.');
    return;
  }

  const order = orders[0];
  const items = Array.isArray(order.order_items) ? order.order_items : [];
  console.log(`\nOrder #${order.order_number} (${order.id})`);
  console.log(`  Items: ${items.length}`);
  for (const item of items) {
    console.log(`  - ${item.product_name} | kds_status=${item.kds_status ?? 'NULL'}`);
  }

  if (items.length === 0) {
    console.log('No items in this order.');
    return;
  }

  const testItem = items[0];
  console.log(`\n=== TEST 2: Bump item "${testItem.product_name}" via RPC ===`);
  const { data: rpcResult, error: e2 } = await supabase.rpc('bump_kds_item', {
    p_order_id: order.id,
    p_item_id: testItem.id,
    p_status: 'ready',
  });

  if (e2) {
    console.error('RPC ERROR:', e2);
    console.log('\n=== TEST 2b: Try direct UPDATE instead ===');
    const { data: d3, error: e3 } = await supabase
      .from('order_items')
      .update({ kds_status: 'ready' })
      .eq('id', testItem.id)
      .select();
    
    if (e3) console.error('DIRECT UPDATE ERROR:', e3);
    else console.log('Direct update result:', d3);
  } else {
    console.log('RPC result:', rpcResult);
  }

  console.log('\n=== TEST 3: Verify item after bump ===');
  const { data: updated, error: e4 } = await supabase
    .from('order_items')
    .select('id, product_name, kds_status')
    .eq('id', testItem.id)
    .single();

  if (e4) console.error('VERIFY ERROR:', e4);
  else console.log('Updated item:', updated);

  console.log('\n=== TEST 4: Check order status ===');
  const { data: updatedOrder, error: e5 } = await supabase
    .from('orders')
    .select('id, order_number, status')
    .eq('id', order.id)
    .single();

  if (e5) console.error('ORDER CHECK ERROR:', e5);
  else console.log('Order after bump:', updatedOrder);
}

test().catch(console.error);
