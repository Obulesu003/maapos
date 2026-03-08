import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const debug = searchParams.get('debug') === '1';

  try {
    let query = supabase
      .from('products')
      .select('*, categories(name, is_active)')
      .order('sort_order', { ascending: true });

    // Only filter available products in non-debug mode
    if (!debug) {
      query = query.eq('is_available', true);
    }

    const { data, error } = await query;

    if (error) {
      console.error('[guest/products] DB error:', error);
      throw error;
    }

    if (debug) {
      // Return raw data for debugging
      return NextResponse.json({
        total: data?.length ?? 0,
        products: (data || []).map((p: any) => ({
          id: p.id,
          name: p.name,
          category_id: p.category_id,
          category_name: p.categories?.name,
          category_active: p.categories?.is_active,
          is_available: p.is_available,
          is_archived: p.is_archived,
          stock_item_id: p.stock_item_id,
        })),
      });
    }

    const products = (data || []).map((p: any) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      price: parseFloat(p.price),
      categoryId: p.category_id,
      categoryName: p.categories?.name,
      isVeg: p.is_veg,
      isAvailable: p.is_available,
      kitchenStation: p.kitchen_station,
      imageUrl: p.image_url,
      pricePerPiece: p.price_per_piece || 0,
      piecesPerPack: p.pieces_per_pack || 1,
      nightSurcharge: parseFloat(p.night_surcharge_rs || '0'),
      minOrderQty: p.min_order_qty || 1,
      guestMinQty: p.guest_min_qty || 1,
      guestMaxQty: p.guest_max_qty ?? null,
      packVariations: p.pack_variations || [],
    }));

    // Deduplicate by name (keep first)
    const seen = new Set<string>();
    const unique = products.filter((p: any) => {
      if (seen.has(p.name)) return false;
      seen.add(p.name);
      return true;
    });

    return NextResponse.json(unique);
  } catch (err: any) {
    console.error('[guest/products] Failed:', err);
    return NextResponse.json([], { status: 200 });
  }
}
