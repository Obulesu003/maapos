import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('categories')
      .select('id, name, is_active, sort_order, night_surcharge_pct, default_guest_min_qty, default_guest_max_qty')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (error) throw error;

    const categories = (data || []).map((c: any) => ({
      id: c.id,
      name: c.name,
      isActive: c.is_active ?? true,
      sortOrder: c.sort_order,
      nightSurchargePct: parseFloat(c.night_surcharge_pct || '0'),
      defaultGuestMinQty: c.default_guest_min_qty || 1,
      defaultGuestMaxQty: c.default_guest_max_qty ?? null,
    }));

    return NextResponse.json(categories);
  } catch (err: any) {
    return NextResponse.json([], { status: 200 });
  }
}
