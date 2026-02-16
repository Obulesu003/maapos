/**
 * Loyalty Edge Function
 *
 * Routes:
 *   GET  /loyalty?customer_id=X              — Get points balance and tier
 *   GET  /loyalty?action=tiers               — List loyalty tiers
 *   GET  /loyalty?action=history&customer_id=X — Points history
 *   POST /loyalty (action: "earn")           — Award points for order
 *   POST /loyalty (action: "redeem")         — Redeem points
 *   POST /loyalty (action: "create-tier")    — Create tier (admin only)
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

// ── GET — Customer Balance & Tier ───────────────────────────────────
async function getCustomerLoyalty(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const customerId = url.searchParams.get("customer_id");

  if (!customerId) return error("customer_id required", 400, undefined, origin);

  const db = getSupabase();

  // Get latest balance
  const { data: latest } = await db
    .from("loyalty_points")
    .select("balance_after")
    .eq("outlet_id", user.outletId)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const balance = latest?.balance_after || 0;

  // Get matching tier
  const { data: tiers } = await db
    .from("loyalty_tiers")
    .select("*")
    .eq("outlet_id", user.outletId)
    .lte("min_points", balance)
    .order("min_points", { ascending: false })
    .limit(1);

  const currentTier = tiers && tiers.length > 0 ? tiers[0] : null;

  // Get next tier
  const { data: nextTiers } = await db
    .from("loyalty_tiers")
    .select("*")
    .eq("outlet_id", user.outletId)
    .gt("min_points", balance)
    .order("min_points", { ascending: true })
    .limit(1);

  const nextTier = nextTiers && nextTiers.length > 0 ? nextTiers[0] : null;

  return success({
    customer_id: customerId,
    balance,
    current_tier: currentTier,
    next_tier: nextTier,
    points_to_next: nextTier ? nextTier.min_points - balance : null,
  }, 200, origin);
}

// ── GET — List Tiers ────────────────────────────────────────────────
async function listTiers(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const db = getSupabase();

  const { data, error: dbError } = await db
    .from("loyalty_tiers")
    .select("*")
    .eq("outlet_id", user.outletId)
    .order("min_points", { ascending: true });

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data || [], 200, origin);
}

// ── GET — Points History ────────────────────────────────────────────
async function getHistory(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const customerId = url.searchParams.get("customer_id");
  const page = parseInt(url.searchParams.get("page") || "1");
  const limit = Math.min(parseInt(url.searchParams.get("limit") || "20"), 100);

  if (!customerId) return error("customer_id required", 400, undefined, origin);

  const db = getSupabase();
  const offset = (page - 1) * limit;

  const { data, error: dbError, count } = await db
    .from("loyalty_points")
    .select("*", { count: "exact" })
    .eq("outlet_id", user.outletId)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success({ history: data || [], total: count || 0, page, limit }, 200, origin);
}

// ── POST — Earn Points ──────────────────────────────────────────────
async function earnPoints(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const { valid, errors, data: body } = await validateBody(req, {
    customer_id: { required: true, type: "uuid" },
    order_id: { type: "uuid" },
    amount: { required: true, type: "number", min: 0 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  // Calculate points: 1 point per ₹10 spent
  const points = Math.floor((body.amount as number) / 10);
  if (points <= 0) return success({ points_earned: 0 }, 200, origin);

  // Get current balance
  const { data: latest } = await db
    .from("loyalty_points")
    .select("balance_after")
    .eq("outlet_id", user.outletId)
    .eq("customer_id", body.customer_id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const currentBalance = latest?.balance_after || 0;
  const newBalance = currentBalance + points;

  const { data, error: dbError } = await db
    .from("loyalty_points")
    .insert({
      outlet_id: user.outletId,
      customer_id: body.customer_id,
      order_id: body.order_id || null,
      points,
      type: "earn",
      description: `Earned ${points} points on order`,
      balance_after: newBalance,
    })
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success({ ...data, points_earned: points, new_balance: newBalance }, 201, origin);
}

// ── POST — Redeem Points ────────────────────────────────────────────
async function redeemPoints(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const { valid, errors, data: body } = await validateBody(req, {
    customer_id: { required: true, type: "uuid" },
    points: { required: true, type: "number", min: 1 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  // Get current balance
  const { data: latest } = await db
    .from("loyalty_points")
    .select("balance_after")
    .eq("outlet_id", user.outletId)
    .eq("customer_id", body.customer_id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const currentBalance = latest?.balance_after || 0;
  const redeemAmount = body.points as number;

  if (redeemAmount > currentBalance) {
    return error(`Insufficient points. Balance: ${currentBalance}`, 400, undefined, origin);
  }

  const newBalance = currentBalance - redeemAmount;

  const { data, error: dbError } = await db
    .from("loyalty_points")
    .insert({
      outlet_id: user.outletId,
      customer_id: body.customer_id,
      points: -redeemAmount,
      type: "redeem",
      description: `Redeemed ${redeemAmount} points`,
      balance_after: newBalance,
    })
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);

  // Calculate discount value: 1 point = ₹0.50
  const discountValue = redeemAmount * 0.5;
  return success({ ...data, discount_value: discountValue, new_balance: newBalance }, 201, origin);
}

// ── POST — Create Tier ──────────────────────────────────────────────
async function createTier(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  if (!["owner", "manager"].includes(user.role)) {
    return error("Admin role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    name: { required: true, type: "string", minLength: 1, maxLength: 50 },
    min_points: { required: true, type: "number", min: 0 },
    discount_percent: { type: "number", min: 0, max: 100 },
    benefits: { type: "array" },
    color: { type: "string", maxLength: 7 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("loyalty_tiers")
    .insert({
      outlet_id: user.outletId,
      name: body.name,
      min_points: body.min_points,
      discount_percent: body.discount_percent || 0,
      benefits: body.benefits || [],
      color: body.color || "#6366f1",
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
    const url = new URL(req.url);
    const action = url.searchParams.get("action");

    if (req.method === "GET") {
      if (action === "tiers") return listTiers(req, user);
      if (action === "history") return getHistory(req, user);
      return getCustomerLoyalty(req, user);
    }

    if (req.method === "POST") {
      const clone = req.clone();
      let body: Record<string, unknown>;
      try {
        body = await clone.json();
      } catch {
        return error("Invalid JSON body", 400, undefined, origin);
      }

      const postAction = body.action as string;
      switch (postAction) {
        case "earn":
          return earnPoints(req, user);
        case "redeem":
          return redeemPoints(req, user);
        case "create-tier":
          return createTier(req, user);
        default:
          return error(`Unknown action: ${postAction}`, 400, undefined, origin);
      }
    }

    return error("Method not allowed", 405, undefined, origin);
  }),
);
