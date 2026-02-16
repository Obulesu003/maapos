/**
 * Aggregator Edge Function
 *
 * Routes:
 *   POST /aggregator (action: "receive-order")  — Receive order from Swiggy/Zomato webhook
 *   PUT  /aggregator (action: "update-status")   — Update aggregator order status
 *   GET  /aggregator?status=X                    — List aggregator orders by status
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

// ── POST — Receive Order ────────────────────────────────────────────
async function receiveOrder(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const { valid, errors, data: body } = await validateBody(req, {
    platform: { required: true, type: "string", enum: ["swiggy", "zomato", "direct"] },
    external_order_id: { type: "string", maxLength: 100 },
    order_data: { required: true, type: "object" },
    total_amount: { required: true, type: "number", min: 0 },
    commission_percent: { type: "number", min: 0, max: 100 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  // Check for duplicate external order
  if (body.external_order_id) {
    const { data: existing } = await db
      .from("aggregator_orders")
      .select("id")
      .eq("outlet_id", user.outletId)
      .eq("platform", body.platform)
      .eq("external_order_id", body.external_order_id)
      .maybeSingle();

    if (existing) {
      return error("Duplicate order: already received", 409, undefined, origin);
    }
  }

  const { data, error: dbError } = await db
    .from("aggregator_orders")
    .insert({
      outlet_id: user.outletId,
      platform: body.platform,
      external_order_id: body.external_order_id,
      order_data: body.order_data,
      total_amount: body.total_amount,
      commission_percent: body.commission_percent || 0,
    })
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data, 201, origin);
}

// ── PUT — Update Status ─────────────────────────────────────────────
async function updateStatus(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const { valid, errors, data: body } = await validateBody(req, {
    order_id: { required: true, type: "uuid" },
    status: {
      required: true,
      type: "string",
      enum: ["received", "accepted", "preparing", "ready", "picked_up", "delivered", "cancelled"],
    },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("aggregator_orders")
    .update({ status: body.status, updated_at: new Date().toISOString() })
    .eq("id", body.order_id)
    .eq("outlet_id", user.outletId)
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  if (!data) return error("Aggregator order not found", 404, undefined, origin);
  return success(data, 200, origin);
}

// ── GET — List Orders ───────────────────────────────────────────────
async function listOrders(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const platform = url.searchParams.get("platform");
  const limit = parseInt(url.searchParams.get("limit") || "50");

  const db = getSupabase();
  let query = db
    .from("aggregator_orders")
    .select("*")
    .eq("outlet_id", user.outletId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (status) query = query.eq("status", status);
  if (platform) query = query.eq("platform", platform);

  const { data, error: dbError } = await query;
  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data || [], 200, origin);
}

// ── Router ──────────────────────────────────────────────────────────
serve(
  withAuth(async ({ req, user }) => {
    const origin = req.headers.get("Origin");

    if (req.method === "GET") {
      return listOrders(req, user);
    }

    if (req.method === "POST") {
      const clone = req.clone();
      let body: Record<string, unknown>;
      try {
        body = await clone.json();
      } catch {
        return error("Invalid JSON body", 400, undefined, origin);
      }

      const action = body.action as string;
      switch (action) {
        case "receive-order":
          return receiveOrder(req, user);
        default:
          return error(`Unknown action: ${action}`, 400, undefined, origin);
      }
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
        case "update-status":
          return updateStatus(req, user);
        default:
          return error(`Unknown action: ${action}`, 400, undefined, origin);
      }
    }

    return error("Method not allowed", 405, undefined, origin);
  }),
);
