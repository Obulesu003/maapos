/**
 * POST /api/admin/repair-menu
 * One-time repair: un-archive all cigarette/sellable products that have a stock_item_id.
 * These get archived by the admin "delete" soft-delete but the inventory still tracks them.
 */
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST() {
  try {
    // 1. Get all cigarette category IDs
    const { data: cigCats } = await supabase
      .from('categories')
      .select('id')
      .ilike('name', 'cigarette%');

    const cigCatIds = (cigCats || []).map((c: any) => c.id);

    // 2. Un-archive all products in cigarette categories that have a stock_item_id
    let cigaretteFixed = 0;
    if (cigCatIds.length > 0) {
      const { data: fixed, error } = await supabase
        .from('products')
        .update({ is_archived: false, is_available: true })
        .in('category_id', cigCatIds)
        .not('stock_item_id', 'is', null)
        .select('id, name');

      if (error) throw error;
      cigaretteFixed = fixed?.length ?? 0;
    }

    // 3. Also un-archive ANY product with stock_item_id that is archived
    // (catches non-cigarette items too)
    const { data: allFixed, error: allErr } = await supabase
      .from('products')
      .update({ is_archived: false, is_available: true })
      .eq('is_archived', true)
      .not('stock_item_id', 'is', null)
      .select('id, name');

    if (allErr) throw allErr;

    const names = (allFixed || []).map((p: any) => p.name);

    return NextResponse.json({
      ok: true,
      cigaretteFixed,
      totalFixed: allFixed?.length ?? 0,
      names,
    });
  } catch (err: any) {
    console.error('[repair-menu]', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
