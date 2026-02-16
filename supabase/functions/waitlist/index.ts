/**
 * Waitlist Edge Function
 *
 * Routes:
 *   GET  /waitlist                         — Active waitlist entries
 *   POST /waitlist (action: "add")         — Add to waitlist
 *   PUT  /waitlist (action: "update-status") — Update waitlist status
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

// ── GET — List Waitlist ─────────────────────────────────────────────
async function listWaitlist(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("waitlist")
    .select("*")
    .eq("outlet_id", user.outletId)
    .in("status", ["waiting", "notified"])
    .order("created_at", { ascending: true });

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data || [], 200, origin);
}

// ── POST — Add to Waitlist ──────────────────────────────────────────
async function addToWaitlist(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const { valid, errors, data: body } = await validateBody(req, {
    customer_name: { required: true, type: "string", minLength: 1, maxLength: 100 },
    customer_phone: { type: "string", maxLength: 20 },
    party_size: { required: true, type: "number", min: 1, max: 50 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  // Auto-estimate wait time based on queue depth
  const { count } = await db
    .from("waitlist")
    .select("*", { count: "exact", head: true })
    .eq("outlet_id", user.outletId)
    .in("status", ["waiting", "notified"]);

  const estimatedWait = ((count || 0) + 1) * 15; // ~15 min per party ahead

  const { data, error: dbError } = await db
    .from("waitlist")
    .insert({
      outlet_id: user.outletId,
      customer_name: body.customer_name,
      customer_phone: body.customer_phone || null,
      party_size: body.party_size,
      estimated_wait: estimatedWait,
    })
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success({ ...data, position: (count || 0) + 1 }, 201, origin);
}

// ── PUT — Update Status ─────────────────────────────────────────────
async function updateWaitlistStatus(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const { valid, errors, data: body } = await validateBody(req, {
    waitlist_id: { required: true, type: "uuid" },
    status: {
      required: true,
      type: "string",
      enum: ["waiting", "notified", "seated", "cancelled"],
    },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("waitlist")
    .update({ status: body.status })
    .eq("id", body.waitlist_id)
    .eq("outlet_id", user.outletId)
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  if (!data) return error("Waitlist entry not found", 404, undefined, origin);
  return success(data, 200, origin);
}

// ── Router ──────────────────────────────────────────────────────────
serve(
  withAuth(async ({ req, user }) => {
    const origin = req.headers.get("Origin");

    if (req.method === "GET") {
      return listWaitlist(req, user);
    }

    if (req.method === "POST" || req.method === "PUT") {
      const clone = req.clone();
      let body: Record<string, unknown>;
      try {
        body = await clone.json();
      } catch {
        return error("Invalid JSON body", 400, undefined, origin);
      }

      const action = body.action as string;
      switch (action) {
        case "add":
          return addToWaitlist(req, user);
        case "update-status":
          return updateWaitlistStatus(req, user);
        default:
          return error(`Unknown action: ${action}`, 400, undefined, origin);
      }
    }

    return error("Method not allowed", 405, undefined, origin);
  }),
);
