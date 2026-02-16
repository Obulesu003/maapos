/**
 * JWT verification middleware for Supabase Edge Functions.
 * Extracts and verifies Supabase JWTs from the Authorization header,
 * parses custom claims (outlet_id, role, staff_id), and provides
 * a withAuth() wrapper for protected handlers.
 */

import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "./cors.ts";
import { error } from "./response.ts";

export interface AuthUser {
  /** Supabase Auth user ID */
  userId: string;
  /** Staff member ID from custom claims */
  staffId: string;
  /** Outlet ID from custom claims */
  outletId: string;
  /** Staff role: owner, manager, captain, waiter, bartender, kitchen */
  role: string;
  /** Staff display name */
  name?: string;
  /** Phone number */
  phone?: string;
}

export interface AuthenticatedRequest {
  req: Request;
  user: AuthUser;
  supabase: SupabaseClient;
}

/**
 * Create a Supabase admin client (service_role key) for server-side operations.
 */
export function getAdminClient(): SupabaseClient {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * Create a Supabase client authenticated with the user's JWT.
 */
export function getUserClient(jwt: string): SupabaseClient {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

  if (!supabaseUrl || !anonKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_ANON_KEY");
  }

  return createClient(supabaseUrl, anonKey, {
    global: {
      headers: { Authorization: `Bearer ${jwt}` },
    },
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * Extract and verify the JWT from the Authorization header.
 * Returns the authenticated user info or null.
 */
export async function verifyAuth(req: Request): Promise<AuthUser | null> {
  const authHeader = req.headers.get("Authorization") || req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }

  const jwt = authHeader.replace("Bearer ", "");

  try {
    const adminClient = getAdminClient();

    // Verify the token with Supabase Auth
    const {
      data: { user },
      error: authError,
    } = await adminClient.auth.getUser(jwt);

    if (authError || !user) {
      return null;
    }

    // Extract custom claims from user metadata / app_metadata
    const metadata = user.user_metadata || {};
    const appMetadata = user.app_metadata || {};

    return {
      userId: user.id,
      staffId: metadata.staff_id || appMetadata.staff_id || "",
      outletId:
        metadata.outlet_id ||
        appMetadata.outlet_id ||
        req.headers.get("x-outlet-id") ||
        "",
      role: metadata.role || appMetadata.role || "waiter",
      name: metadata.name,
      phone: user.phone || metadata.phone,
    };
  } catch {
    return null;
  }
}

/**
 * Handler type for authenticated Edge Functions.
 */
export type AuthHandler = (
  ctx: AuthenticatedRequest,
) => Promise<Response> | Response;

/**
 * Wrap a handler with JWT authentication.
 * Automatically handles CORS preflight and returns 401 for invalid/missing tokens.
 *
 * Usage:
 * ```ts
 * import { withAuth } from "../_shared/auth.ts";
 * import { success } from "../_shared/response.ts";
 *
 * Deno.serve(withAuth(async ({ req, user, supabase }) => {
 *   return success({ user });
 * }));
 * ```
 */
export function withAuth(
  handler: AuthHandler,
): (req: Request) => Promise<Response> {
  return async (req: Request): Promise<Response> => {
    // Handle CORS preflight
    const corsResponse = handleCors(req);
    if (corsResponse) return corsResponse;

    const origin = req.headers.get("Origin");

    // Verify JWT
    const user = await verifyAuth(req);
    if (!user) {
      return error(
        "Unauthorized: Invalid or missing authentication token",
        401,
        undefined,
        origin,
      );
    }

    // Create authenticated Supabase client
    const jwt = (
      req.headers.get("Authorization") || req.headers.get("authorization") || ""
    ).replace("Bearer ", "");
    const supabase = getUserClient(jwt);

    try {
      return await handler({ req, user, supabase });
    } catch (err) {
      console.error("Handler error:", err);
      return error("Internal server error", 500, undefined, origin);
    }
  };
}
