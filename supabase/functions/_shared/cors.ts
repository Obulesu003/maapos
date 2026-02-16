/**
 * CORS configuration for Supabase Edge Functions.
 * Reads allowed origins from CORS_ORIGINS env var (comma-separated).
 * Defaults to localhost:3000 for development.
 */

const corsEnv = Deno.env.get("CORS_ORIGINS");

if (!corsEnv && Deno.env.get("DENO_ENV") === "production") {
  console.error(
    "⚠️ CRITICAL: CORS_ORIGINS not set in production! " +
    "Falling back to localhost. Set CORS_ORIGINS to your production domain(s)."
  );
}

const ALLOWED_ORIGINS = (corsEnv || "http://localhost:3000")
  .split(",")
  .map((o) => o.trim());

/**
 * Build CORS headers for a given request origin.
 * If the origin is in the allowed list, it is reflected back.
 * Otherwise, falls back to the first allowed origin.
 */
export function corsHeaders(origin?: string | null): Record<string, string> {
  const allowedOrigin =
    origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];

  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-requested-with",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Max-Age": "86400",
  };
}

/**
 * Handle CORS preflight (OPTIONS) requests.
 * Returns a 204 response with CORS headers if the request is OPTIONS,
 * or null if the request should continue to the handler.
 */
export function handleCors(req: Request): Response | null {
  const origin = req.headers.get("Origin");

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders(origin),
    });
  }

  return null;
}
