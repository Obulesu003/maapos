/**
 * POST /api/admin/sync-item
 * Server-side product sync using service role key.
 * Creates or updates a menu product linked to a stock item.
 * Using service role bypasses RLS so the write and the guest read use the same authority.
 */
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: NextRequest) {
  try {
    const { item, variants } = await req.json();

    if (!item?.id || !item?.name) {
      return NextResponse.json({ error: 'Missing item data' }, { status: 400 });
    }

    const category: string = (item.category || '').toLowerCase();
    const isCigarette = ['cigarettes', 'cigerretes', 'cigarretes', 'cigarette'].includes(category);

    if (isCigarette) {
      await syncCigarette(item, variants || []);
    } else if (item.sell_price > 0) {
      await syncSimple(item);
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error('[sync-item]', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

async function getCigaretteCategory(): Promise<string> {
  // Get all cigarette-named categories, pick active one, delete duplicates
  const { data: rows } = await supabase
    .from('categories')
    .select('id, is_active, name')
    .ilike('name', 'cigarette%');

  if (!rows || rows.length === 0) {
    const { data: newCat, error } = await supabase
      .from('categories')
      .insert({ name: 'Cigarettes', sort_order: 1, is_active: true })
      .select('id')
      .single();
    if (error || !newCat) throw new Error('Failed to create Cigarettes category');
    return newCat.id;
  }

  const canonical = rows.find(r => r.is_active) ?? rows[0];

  // Activate canonical
  await supabase.from('categories').update({ is_active: true, sort_order: 1 }).eq('id', canonical.id);

  // Merge and delete duplicates
  const dupeIds = rows.filter(r => r.id !== canonical.id).map(r => r.id);
  if (dupeIds.length > 0) {
    await supabase.from('products').update({ category_id: canonical.id }).in('category_id', dupeIds);
    await supabase.from('categories').delete().in('id', dupeIds);
  }

  return canonical.id;
}

async function syncCigarette(item: any, variants: any[]) {
  const categoryId = await getCigaretteCategory();

  const cleanName = item.name
    .replace(/ \d+ ?pack/gi, '')
    .replace(/ pack of \d+/gi, '')
    .replace(/ \d+s\b/gi, '')
    .trim();

  const packVariations = (variants || []).map((v: any) => ({
    name: v.name,
    price: v.sell_price,
    piecesPerPack: v.pieces_per_pack || 10,
  }));

  const productData = {
    name: cleanName,
    price: item.sell_price || 0,
    category_id: categoryId,
    is_available: true,
    is_archived: false,
    is_veg: true,
    kitchen_station: null,
    price_per_piece: item.price_per_piece || null,
    pieces_per_pack: item.pieces_per_pack || 20,
    image_url: item.image_url || null,
    night_surcharge_rs: item.night_surcharge_rs || 0,
    pack_variations: packVariations,
    stock_item_id: item.id,
  };

  // Upsert: try stock_item_id first (most reliable), then name
  const { data: byId } = await supabase
    .from('products').select('id').eq('stock_item_id', item.id).limit(1);
  const { data: byName } = await supabase
    .from('products').select('id').eq('name', cleanName).limit(1);

  const existingId = byId?.[0]?.id ?? byName?.[0]?.id ?? null;

  if (existingId) {
    await supabase.from('products').update(productData).eq('id', existingId);
    // Also un-archive any OTHER products sharing this stock_item_id or name
    await supabase.from('products')
      .update({ is_archived: false, is_available: true, stock_item_id: item.id })
      .eq('stock_item_id', item.id);
  } else {
    await supabase.from('products').insert(productData);
  }

  // Ensure recipe exists
  const { data: prodRow } = await supabase
    .from('products').select('id').eq('stock_item_id', item.id).limit(1);
  const prodId = prodRow?.[0]?.id;
  if (prodId) {
    const { data: recipe } = await supabase
      .from('recipes').select('id').eq('product_id', prodId).limit(1);
    if (!recipe || recipe.length === 0) {
      await supabase.from('recipes').insert({ product_id: prodId, ingredient_id: item.id, quantity: 1 });
    }
  }

  // Deactivate old variant-specific cards
  if (variants && variants.length > 0) {
    const variantNames = variants.map((v: any) => `${item.name} ${v.name}`);
    await supabase.from('products').update({ is_available: false }).in('name', variantNames);
  }
}

async function syncSimple(item: any) {
  const catName = item.category || 'Other';

  const { data: catRows } = await supabase
    .from('categories').select('id').ilike('name', catName).limit(1);

  let categoryId: string;
  if (catRows && catRows.length > 0) {
    categoryId = catRows[0].id;
    await supabase.from('categories').update({ is_active: true }).eq('id', categoryId);
  } else {
    const { data: newCat } = await supabase
      .from('categories')
      .insert({ name: catName, sort_order: 90, is_active: true })
      .select('id').single();
    if (!newCat) return;
    categoryId = newCat.id;
  }

  const productData = {
    name: item.name,
    price: item.sell_price || 0,
    category_id: categoryId,
    is_available: true,
    is_archived: false,
    is_veg: true,
    stock_item_id: item.id,
  };

  const { data: existing } = await supabase
    .from('products').select('id').eq('name', item.name).limit(1);

  if (existing && existing.length > 0) {
    await supabase.from('products').update(productData).eq('id', existing[0].id);
  } else {
    await supabase.from('products').insert(productData);
  }
}
