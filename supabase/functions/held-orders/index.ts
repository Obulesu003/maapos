/**
 * Held Orders Edge Function
 *
 * Routes:
 *   POST /held-orders (action: "hold")    — Save current cart as held order
 *   GET  /held-orders                     — List active held orders
 *   POST /held-orders (action: "recall")  — Recall held order back to cart
 *   DELETE /held-orders?id=X              — Cancel/discard held order
 *   POST /held-orders (action: "split")   — Create split bill for an order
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

// ── POST — Hold Order ───────────────────────────────────────────────
async function holdOrder(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const { valid, errors, data: body } = await validateBody(req, {
    items: { required: true, type: "array", minItems: 1 },
    table_id: { type: "uuid" },
    customer_name: { type: "string", maxLength: 100 },
    order_type: { type: "string", enum: ["dine_in", "takeaway", "delivery"] },
    notes: { type: "string", maxLength: 500 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("held_orders")
    .insert({
      outlet_id: user.outletId,
      staff_id: user.userId,
      table_id: body.table_id || null,
      customer_name: body.customer_name || null,
      items: body.items,
      order_type: body.order_type || "dine_in",
      notes: body.notes || null,
    })
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data, 201, origin);
}

// ── GET — List Held Orders ──────────────────────────────────────────
async function listHeldOrders(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("held_orders")
    .select("*")
    .eq("outlet_id", user.outletId)
    .eq("status", "held")
    .gt("expires_at", new Date().toISOString())
    .order("held_at", { ascending: false });

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data || [], 200, origin);
}

// ── POST — Recall Held Order ────────────────────────────────────────
async function recallOrder(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const { valid, errors, data: body } = await validateBody(req, {
    held_order_id: { required: true, type: "uuid" },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  // Get the held order
  const { data: held, error: fetchError } = await db
    .from("held_orders")
    .select("*")
    .eq("id", body.held_order_id)
    .eq("outlet_id", user.outletId)
    .eq("status", "held")
    .single();

  if (fetchError || !held) {
    return error("Held order not found or already recalled", 404, undefined, origin);
  }

  // Mark as recalled
  await db
    .from("held_orders")
    .update({ status: "recalled" })
    .eq("id", body.held_order_id);

  return success(held, 200, origin);
}

// ── DELETE — Cancel Held Order ──────────────────────────────────────
async function cancelHeldOrder(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const id = url.searchParams.get("id");

  if (!id) return error("id query parameter required", 400, undefined, origin);

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("held_orders")
    .update({ status: "cancelled" })
    .eq("id", id)
    .eq("outlet_id", user.outletId)
    .eq("status", "held")
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  if (!data) return error("Held order not found", 404, undefined, origin);
  return success(data, 200, origin);
}

// ── POST — Split Bill ───────────────────────────────────────────────
async function splitBill(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const { valid, errors, data: body } = await validateBody(req, {
    order_id: { required: true, type: "uuid" },
    split_type: { required: true, type: "string", enum: ["equal", "by_item", "custom", "by_seat"] },
    splits: { required: true, type: "array", minItems: 2 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("split_bills")
    .insert({
      order_id: body.order_id,
      outlet_id: user.outletId,
      split_type: body.split_type,
      splits: body.splits,
    })
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data, 201, origin);
}

// ── Router ──────────────────────────────────────────────────────────
serve(
  withAuth(async ({ req, user }) => {
    const origin = req.headers.get("Origin");

    if (req.method === "GET") {
      return listHeldOrders(req, user);
    }

    if (req.method === "DELETE") {
      return cancelHeldOrder(req, user);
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
        case "hold":
          return holdOrder(req, user);
        case "recall":
          return recallOrder(req, user);
        case "split":
          return splitBill(req, user);
        default:
          return error(`Unknown action: ${action}`, 400, undefined, origin);
      }
    }

    return error("Method not allowed", 405, undefined, origin);
  }),
);
