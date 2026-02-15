/**
 * Feature Flags Edge Function
 *
 * Routes:
 *   GET  /feature-flags            — List all flags for outlet
 *   GET  /feature-flags?key=X      — Get specific flag
 *   PUT  /feature-flags (action: "toggle")        — Toggle flag (admin only)
 *   PUT  /feature-flags (action: "update-config")  — Update flag config (admin only)
 */

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { success, error } from "../_shared/response.ts";
import { withAuth, type AuthUser } from "../_shared/auth.ts";
import { validateBody } from "../_shared/validate.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function getSupabase() {
  return createClient(supabaseUrl, supabaseServiceKey);
}

function flattenErrors(errors: Record<string, string[]>): string {
  return Object.values(errors).flat().join("; ");
}

// ── GET — List Flags ────────────────────────────────────────────────
async function listFlags(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const key = url.searchParams.get("key");

  const db = getSupabase();

  if (key) {
    const { data, error: dbError } = await db
      .from("feature_flags")
      .select("*")
      .eq("outlet_id", user.outletId)
      .eq("flag_key", key)
      .maybeSingle();

    if (dbError) return error(dbError.message, 500, undefined, origin);
    if (!data) return success({ enabled: false, config: {} }, 200, origin);
    return success(data, 200, origin);
  }

  const { data, error: dbError } = await db
    .from("feature_flags")
    .select("*")
    .eq("outlet_id", user.outletId)
    .order("flag_key");

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data || [], 200, origin);
}

// ── PUT — Toggle Flag ───────────────────────────────────────────────
async function toggleFlag(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (!["owner", "manager"].includes(user.role)) {
    return error("Admin role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    flag_key: { required: true, type: "string", maxLength: 100 },
    enabled: { required: true, type: "boolean" },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  // Upsert: create if not exists, update if exists
  const { data, error: dbError } = await db
    .from("feature_flags")
    .upsert(
      {
        outlet_id: user.outletId,
        flag_key: body.flag_key,
        enabled: body.enabled,
        updated_at: new Date().toISOString(),
        updated_by: user.userId,
      },
      { onConflict: "outlet_id,flag_key" },
    )
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data, 200, origin);
}

// ── PUT — Update Config ─────────────────────────────────────────────
async function updateConfig(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (!["owner", "manager"].includes(user.role)) {
    return error("Admin role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    flag_key: { required: true, type: "string", maxLength: 100 },
    config: { required: true, type: "object" },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("feature_flags")
    .upsert(
      {
        outlet_id: user.outletId,
        flag_key: body.flag_key,
        config: body.config,
        updated_at: new Date().toISOString(),
        updated_by: user.userId,
      },
      { onConflict: "outlet_id,flag_key" },
    )
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data, 200, origin);
}

// ── Router ──────────────────────────────────────────────────────────
serve(
  withAuth(async ({ req, user }) => {
    const origin = req.headers.get("Origin");

    if (req.method === "GET") {
      return listFlags(req, user);
    }

    if (req.method === "PUT") {
      const clone = req.clone();
      let body: Record<string, unknown>;
      try {
        body = await clone.json();
      } catch {
        return error("Invalid JSON body", 400, undefined, origin);
      }

      const action = body.action as string;
      switch (action) {
        case "toggle":
          return toggleFlag(req, user);
        case "update-config":
          return updateConfig(req, user);
        default:
          return error(`Unknown action: ${action}`, 400, undefined, origin);
      }
    }

    return error("Method not allowed", 405, undefined, origin);
  }),
);
