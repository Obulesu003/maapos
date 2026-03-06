/**
 * GET /api/guest/customer-lookup?phone=9876543210
 *
 * Public endpoint — no auth required.
 * Looks up a customer by phone in the main customers table (via secure RPC),
 * so the guest checkout can auto-fill name from POS customer database.
 *
 * Returns: { name: string | null }
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// 20 lookups/min per IP (user typing their phone number)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  if (entry.count >= 20) return true;
  entry.count++;
  return false;
}

export async function GET(request: NextRequest) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    request.headers.get('x-real-ip') ||
    'unknown';

  if (checkRateLimit(ip)) {
    return NextResponse.json({ name: null }, { status: 429 });
  }

  const phone = request.nextUrl.searchParams.get('phone')?.trim();
  if (!phone || phone.length < 10) {
    return NextResponse.json({ name: null });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json({ name: null });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey);

  // Call the SECURITY DEFINER RPC that can read both customers and guest_profiles
  const { data, error } = await supabase
    .rpc('lookup_customer_by_phone', { p_phone: phone })
    .maybeSingle();

  if (error) {
    console.error('[CustomerLookup] RPC error:', error);
    return NextResponse.json({ name: null });
  }

  return NextResponse.json({
    name: data?.customer_name || null,
  });
}
