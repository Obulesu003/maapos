/**
 * Next.js Middleware — CSRF protection for API routes.
 *
 * Validates the Origin header on non-GET requests to /api/*,
 * except for webhook endpoints (which use their own signature verification).
 */

import { NextRequest, NextResponse } from 'next/server';

/** Paths that bypass CSRF checks (they verify signatures themselves). */
const CSRF_EXEMPT_PATHS = [
  '/api/payments/webhook',
];

/** Allowed origins for CSRF validation. */
function getAllowedOrigins(): string[] {
  const origins: string[] = [];

  // Always allow the app's own URL
  if (process.env.NEXT_PUBLIC_APP_URL) {
    origins.push(process.env.NEXT_PUBLIC_APP_URL);
  }

  // Add configured allowed origins
  if (process.env.ALLOWED_ORIGINS) {
    origins.push(...process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()));
  }

  // Dev defaults
  if (origins.length === 0) {
    origins.push('http://localhost:3000', 'http://localhost:3001');
  }

  return origins;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Only apply CSRF to API routes
  if (!pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  // Skip CSRF for safe methods
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    return NextResponse.next();
  }

  // Skip CSRF for webhook endpoints
  if (CSRF_EXEMPT_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Validate Origin header
  const origin = request.headers.get('origin');

  // If no origin header (e.g., server-to-server), check referer
  if (!origin) {
    const referer = request.headers.get('referer');
    if (referer) {
      try {
        const refererOrigin = new URL(referer).origin;
        const allowed = getAllowedOrigins();
        if (!allowed.some((a) => refererOrigin === a)) {
          return new NextResponse(
            JSON.stringify({ error: 'CSRF validation failed' }),
            { status: 403, headers: { 'Content-Type': 'application/json' } }
          );
        }
      } catch {
        // Invalid referer URL — block
        return new NextResponse(
          JSON.stringify({ error: 'CSRF validation failed' }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }
    // No origin and no referer — allow (could be same-origin fetch or curl)
    return NextResponse.next();
  }

  // Always allow same-origin requests: Origin matches the request's own Host.
  // This covers any deployment URL without needing NEXT_PUBLIC_APP_URL configured.
  const host = request.headers.get('host');
  if (host && (origin === `https://${host}` || origin === `http://${host}`)) {
    return NextResponse.next();
  }

  const allowed = getAllowedOrigins();
  if (!allowed.some((a) => origin === a)) {
    return new NextResponse(
      JSON.stringify({ error: 'CSRF validation failed: origin not allowed' }),
      { status: 403, headers: { 'Content-Type': 'application/json' } }
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: '/api/:path*',
};
