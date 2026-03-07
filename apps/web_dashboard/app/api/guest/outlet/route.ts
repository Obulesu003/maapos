/**
 * GET /api/guest/outlet
 * Returns the first active outlet's ID so the guest cart can use a real UUID.
 * NEXT_PUBLIC_OUTLET_ID env var overrides this if set.
 */
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function GET() {
  // Env var override — fastest path
  const envOutletId = process.env.NEXT_PUBLIC_OUTLET_ID;
  if (envOutletId && envOutletId !== '11111111-1111-1111-1111-111111111111') {
    return NextResponse.json({ outletId: envOutletId });
  }

  try {
    const { data, error } = await supabase
      .from('outlets')
      .select('id')
      .limit(1)
      .single();

    if (error || !data?.id) {
      return NextResponse.json({ outletId: null }, { status: 404 });
    }

    return NextResponse.json({ outletId: data.id });
  } catch (err) {
    return NextResponse.json({ outletId: null }, { status: 500 });
  }
}
