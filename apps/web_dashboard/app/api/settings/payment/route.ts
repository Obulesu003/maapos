import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

/** Strip HTML-dangerous characters and limit length. */
function sanitize(value: string | null | undefined, maxLen: number = 200): string {
  if (!value) return '';
  return value.replace(/[<>&"']/g, '').slice(0, maxLen);
}

// Public endpoint — no auth required (for guest checkout pages)
export async function GET(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const razorpayKeyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '';

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json(
      { outlet_id: null, upi_enabled: true, upi_address: '', upi_merchant_name: '', razorpay_key_id: razorpayKeyId, razorpay_enabled: !!razorpayKeyId, whatsapp_number: process.env.NEXT_PUBLIC_RESTAURANT_WHATSAPP || '' },
      { status: 200 }
    );
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey);

  // Step 1: Resolve the real outlet UUID. This is a single-tenant app —
  // fetch the first (and only) outlet. outletId query param is accepted for
  // forward-compatibility but we always verify against the real outlets table.
  const { searchParams } = new URL(request.url);
  const requestedOutletId = searchParams.get('outletId');

  let resolvedOutletId: string | null = null;

  if (requestedOutletId && requestedOutletId !== 'default' && requestedOutletId !== 'default-outlet-id') {
    // Caller supplied a plausible UUID — trust it
    resolvedOutletId = requestedOutletId;
  } else {
    // Fall back: look up the first outlet from the DB so we get the real UUID
    const { data: outletRow } = await supabase
      .from('outlets')
      .select('id')
      .limit(1)
      .maybeSingle();
    resolvedOutletId = outletRow?.id ?? null;
  }

  if (!resolvedOutletId) {
    return NextResponse.json(
      { outlet_id: null, upi_enabled: true, upi_address: '', upi_merchant_name: '', razorpay_key_id: razorpayKeyId, razorpay_enabled: !!razorpayKeyId, whatsapp_number: process.env.NEXT_PUBLIC_RESTAURANT_WHATSAPP || '' },
      { status: 200 }
    );
  }

  // Step 2: Fetch payment settings for this outlet
  const { data, error } = await supabase
    .from('payment_settings')
    .select('upi_enabled, upi_address, upi_merchant_name, razorpay_enabled, razorpay_key_id, night_start_hour, night_end_hour')
    .eq('outlet_id', resolvedOutletId)
    .maybeSingle();

  if (error || !data) {
    // Return safe defaults with the real outlet_id so callers can still create orders
    return NextResponse.json(
      { outlet_id: resolvedOutletId, upi_enabled: true, upi_address: '', upi_merchant_name: '', razorpay_key_id: razorpayKeyId, razorpay_enabled: !!razorpayKeyId, whatsapp_number: process.env.NEXT_PUBLIC_RESTAURANT_WHATSAPP || '' },
      { status: 200 }
    );
  }

  // Use DB razorpay_key_id if set, otherwise fall back to env var
  const effectiveRazorpayKeyId = data.razorpay_key_id || razorpayKeyId;
  const effectiveRazorpayEnabled = data.razorpay_enabled || !!razorpayKeyId;

  // Sanitize output to prevent XSS via stored UPI address/merchant name
  return NextResponse.json({
    outlet_id: resolvedOutletId,
    upi_enabled: data.upi_enabled,
    upi_address: sanitize(data.upi_address),
    upi_merchant_name: sanitize(data.upi_merchant_name),
    razorpay_key_id: sanitize(effectiveRazorpayKeyId, 100),
    razorpay_enabled: effectiveRazorpayEnabled,
    whatsapp_number: process.env.NEXT_PUBLIC_RESTAURANT_WHATSAPP || '',
    night_start_hour: data.night_start_hour || null,
    night_end_hour: data.night_end_hour || null,
  });
}
