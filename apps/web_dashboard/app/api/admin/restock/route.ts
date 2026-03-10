/**
 * POST /api/admin/restock
 * Server-side stock increment using service role key — bypasses RLS.
 * Records previous_stock and new_stock in inventory_transactions for full audit trail.
 */
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';


export async function POST(req: NextRequest) {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    return NextResponse.json({ error: 'Server misconfigured: SUPABASE_SERVICE_ROLE_KEY missing' }, { status: 500 });
  }
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey);

  try {
    const { stockItemId, variantId, quantity, notes, outletId } = await req.json();

    if (!stockItemId || !quantity || quantity <= 0) {
      return NextResponse.json({ error: 'Missing stockItemId or quantity' }, { status: 400 });
    }

    if (variantId) {
      // --- Variant restock ---
      const { data: v, error: fetchErr } = await supabase
        .from('stock_variants')
        .select('current_stock, name')
        .eq('id', variantId)
        .single();

      if (fetchErr || !v) return NextResponse.json({ error: 'Variant not found' }, { status: 404 });

      const prevStock = v.current_stock ?? 0;
      const newStock = prevStock + quantity;

      await supabase.from('stock_variants')
        .update({ current_stock: newStock })
        .eq('id', variantId);

      await supabase.from('inventory_transactions').insert({
        stock_item_id: stockItemId,
        variant_id: variantId,
        outlet_id: outletId || null,
        type: 'purchase',
        quantity,
        previous_stock: prevStock,
        new_stock: newStock,
        notes: notes || 'Restock',
      });

      return NextResponse.json({ ok: true, previousStock: prevStock, newStock });
    } else {
      // --- Main item restock ---
      const { data: item, error: fetchErr } = await supabase
        .from('stock_items')
        .select('current_stock, name')
        .eq('id', stockItemId)
        .single();

      if (fetchErr || !item) return NextResponse.json({ error: 'Stock item not found' }, { status: 404 });

      const prevStock = item.current_stock ?? 0;
      const newStock = prevStock + quantity;

      await supabase.from('stock_items')
        .update({ current_stock: newStock })
        .eq('id', stockItemId);

      await supabase.from('inventory_transactions').insert({
        stock_item_id: stockItemId,
        outlet_id: outletId || null,
        type: 'purchase',
        quantity,
        previous_stock: prevStock,
        new_stock: newStock,
        notes: notes || 'Restock',
      });

      return NextResponse.json({ ok: true, previousStock: prevStock, newStock });
    }
  } catch (err: any) {
    console.error('[restock]', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
