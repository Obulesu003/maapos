/**
 * GET /api/settings/notification-contacts
 *
 * Public endpoint — no auth required (called by guest cart page).
 * Returns all active notification contacts for the outlet.
 *
 * Returns: { contacts: [{ name: string, phone: string }] }
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Simple rate limiting (10 req/min per IP)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  if (entry.count >= 10) return true;
  entry.count++;
  return false;
}

export async function GET(request: NextRequest) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    request.headers.get('x-real-ip') ||
    'unknown';

  if (checkRateLimit(ip)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json({ contacts: [] });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey);

  // Resolve outlet — single-tenant, fetch first outlet
  const { data: outletRow } = await supabase
    .from('outlets')
    .select('id')
    .limit(1)
    .maybeSingle();

  if (!outletRow?.id) {
    return NextResponse.json({ contacts: [] });
  }

  const { data, error } = await supabase
    .from('notification_contacts')
    .select('name, phone')
    .eq('outlet_id', outletRow.id)
    .eq('is_active', true)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('[NotificationContacts] DB error:', error);
    return NextResponse.json({ contacts: [] });
  }

  return NextResponse.json({ contacts: data || [] });
}
