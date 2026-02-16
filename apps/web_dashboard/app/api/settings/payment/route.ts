import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

/** Strip HTML-dangerous characters and limit length. */
function sanitize(value: string | null | undefined, maxLen: number = 200): string {
  if (!value) return '';
  return value.replace(/[<>&"']/g, '').slice(0, maxLen);
}

// Public endpoint — no auth required (for guest checkout pages)
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const outletId = searchParams.get('outletId') || 'default-outlet-id';

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json(
      { upi_enabled: true, upi_address: '', upi_merchant_name: '' },
      { status: 200 }
    );
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey);

  const { data, error } = await supabase
    .from('payment_settings')
    .select('upi_enabled, upi_address, upi_merchant_name')
    .eq('outlet_id', outletId)
    .maybeSingle();

  if (error || !data) {
    // Return safe defaults — never expose Razorpay keys via public endpoint
    return NextResponse.json(
      { upi_enabled: true, upi_address: '', upi_merchant_name: '' },
      { status: 200 }
    );
  }

  // Sanitize output to prevent XSS via stored UPI address/merchant name
  return NextResponse.json({
    upi_enabled: data.upi_enabled,
    upi_address: sanitize(data.upi_address),
    upi_merchant_name: sanitize(data.upi_merchant_name),
  });
}
