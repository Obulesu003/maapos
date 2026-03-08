/**
 * POST /api/admin/clean-menu
 * Permanently deletes all products that have no backing stock item
 * (stock_item_id is null or points to a stock_items row that no longer exists).
 * Also deletes their recipes first to avoid FK constraint errors.
 */
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST() {
  try {
    // 1. Get ALL products (any status) with no stock_item_id or orphaned stock_item_id
    const { data: allProducts, error: fetchErr } = await supabase
      .from('products')
      .select('id, name, stock_item_id');

    if (fetchErr) throw fetchErr;
    if (!allProducts || allProducts.length === 0) {
      return NextResponse.json({ ok: true, deleted: 0, names: [] });
    }

    // 2. Products with no stock_item_id at all
    const noStockId = allProducts.filter((p: any) => !p.stock_item_id);

    // 3. Products with a stock_item_id — verify the stock item still exists
    const hasStockId = allProducts.filter((p: any) => !!p.stock_item_id);
    let orphaned: any[] = [];
    if (hasStockId.length > 0) {
      const stockIds = [...new Set(hasStockId.map((p: any) => p.stock_item_id))];
      const { data: existingStock } = await supabase
        .from('stock_items')
        .select('id')
        .in('id', stockIds);

      const existingSet = new Set((existingStock || []).map((s: any) => s.id));
      orphaned = hasStockId.filter((p: any) => !existingSet.has(p.stock_item_id));
    }

    const toDelete = [...noStockId, ...orphaned];
    if (toDelete.length === 0) {
      return NextResponse.json({ ok: true, deleted: 0, names: [], message: 'All products have valid stock items' });
    }

    const deleteIds = toDelete.map((p: any) => p.id);

    // 4. Delete recipes first (FK constraint)
    await supabase.from('recipes').delete().in('product_id', deleteIds);

    // 5. Delete the products
    const { error: deleteErr } = await supabase
      .from('products')
      .delete()
      .in('id', deleteIds);

    if (deleteErr) throw deleteErr;

    return NextResponse.json({
      ok: true,
      deleted: toDelete.length,
      names: toDelete.map((p: any) => p.name),
    });
  } catch (err: any) {
    console.error('[clean-menu]', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
