/**
 * Standard response helpers for Supabase Edge Functions.
 * All responses follow the envelope: { success, data?, error?, message? }
 */

import { corsHeaders } from "./cors.ts";

interface SuccessEnvelope<T = unknown> {
  success: true;
  data: T;
}

interface ErrorEnvelope {
  success: false;
  error: string;
  message: string;
  details?: Record<string, string[]>;
}

/**
 * Return a successful JSON response.
 */
export function success<T = unknown>(
  data: T,
  status = 200,
  origin?: string | null,
): Response {
  const body: SuccessEnvelope<T> = { success: true, data };
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders(origin),
    },
  });
}

/**
 * Return an error JSON response.
 */
export function error(
  message: string,
  status = 400,
  details?: Record<string, string[]>,
  origin?: string | null,
): Response {
  const body: ErrorEnvelope = {
    success: false,
    error: status >= 500 ? "internal_error" : "request_error",
    message,
    ...(details && { details }),
  };
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders(origin),
    },
  });
}
