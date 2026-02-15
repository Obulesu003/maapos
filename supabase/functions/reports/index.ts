/**
 * Reports Edge Function
 *
 * Routes:
 *   GET /reports?type=daily-summary&from=DATE&to=DATE   — Daily sales summary
 *   GET /reports?type=hourly-pattern&days=30            — Hourly sales pattern
 *   GET /reports?type=top-products&days=30&limit=10     — Top selling products
 *   GET /reports?type=staff-summary&from=DATE&to=DATE   — Staff performance
 *   GET /reports?type=category-breakdown&days=30         — Revenue by category
 */

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { success, error } from "../_shared/response.ts";
import { withAuth, type AuthUser } from "../_shared/auth.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function getSupabase() {
  return createClient(supabaseUrl, supabaseServiceKey);
}

// ── Daily Summary ───────────────────────────────────────────────────
async function dailySummary(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");

  const db = getSupabase();
  let query = db
    .from("daily_sales_summary")
    .select("*")
    .eq("outlet_id", user.outletId)
    .order("sale_date", { ascending: false });

  if (from) query = query.gte("sale_date", from);
  if (to) query = query.lte("sale_date", to);

  const { data, error: dbError } = await query;
  if (dbError) {
    // Materialized view might not exist yet — fall back to direct query
    if (dbError.message.includes("does not exist")) {
      return success([], 200, origin);
    }
    return error(dbError.message, 500, undefined, origin);
  }
  return success(data || [], 200, origin);
}

// ── Hourly Pattern ──────────────────────────────────────────────────
async function hourlyPattern(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const days = parseInt(url.searchParams.get("days") || "30");

  const db = getSupabase();
  const { data, error: dbError } = await db.rpc("get_hourly_sales_pattern", {
    p_outlet_id: user.outletId,
    p_days: days,
  });

  if (dbError) {
    // RPC might not exist yet
    if (dbError.message.includes("does not exist")) {
      return success([], 200, origin);
    }
    return error(dbError.message, 500, undefined, origin);
  }
  return success(data || [], 200, origin);
}

// ── Top Products ────────────────────────────────────────────────────
async function topProducts(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const days = parseInt(url.searchParams.get("days") || "30");
  const limit = Math.min(parseInt(url.searchParams.get("limit") || "10"), 50);

  const db = getSupabase();
  const { data, error: dbError } = await db.rpc("get_top_products", {
    p_outlet_id: user.outletId,
    p_days: days,
    p_limit: limit,
  });

  if (dbError) {
    if (dbError.message.includes("does not exist")) {
      return success([], 200, origin);
    }
    return error(dbError.message, 500, undefined, origin);
  }
  return success(data || [], 200, origin);
}

// ── Staff Summary ───────────────────────────────────────────────────
async function staffSummary(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const days = parseInt(url.searchParams.get("days") || "30");

  const db = getSupabase();
  const since = from || new Date(Date.now() - days * 86400000).toISOString();

  let query = db
    .from("orders")
    .select("staff_id, total, created_at")
    .eq("outlet_id", user.outletId)
    .neq("status", "cancelled")
    .gte("created_at", since);

  if (to) query = query.lte("created_at", to);

  const { data: orders, error: dbError } = await query;
  if (dbError) return error(dbError.message, 500, undefined, origin);

  // Get staff names
  const { data: staff } = await db
    .from("staff")
    .select("id, name")
    .eq("outlet_id", user.outletId);

  const staffMap = new Map((staff || []).map((s: any) => [s.id, s.name]));

  // Aggregate by staff
  const statsMap = new Map<string, { name: string; orders: number; revenue: number }>();
  for (const order of orders || []) {
    const id = order.staff_id;
    if (!id) continue;
    const existing = statsMap.get(id) || { name: staffMap.get(id) || "Unknown", orders: 0, revenue: 0 };
    existing.orders++;
    existing.revenue += order.total || 0;
    statsMap.set(id, existing);
  }

  const result = Array.from(statsMap.entries())
    .map(([staff_id, stats]) => ({
      staff_id,
      name: stats.name,
      order_count: stats.orders,
      total_revenue: Math.round(stats.revenue * 100) / 100,
      avg_order_value: stats.orders > 0 ? Math.round((stats.revenue / stats.orders) * 100) / 100 : 0,
    }))
    .sort((a, b) => b.total_revenue - a.total_revenue);

  return success(result, 200, origin);
}

// ── Category Breakdown ──────────────────────────────────────────────
async function categoryBreakdown(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const days = parseInt(url.searchParams.get("days") || "30");

  const db = getSupabase();
  const { data, error: dbError } = await db.rpc("get_category_revenue", {
    p_outlet_id: user.outletId,
    p_days: days,
  });

  if (dbError) {
    if (dbError.message.includes("does not exist")) {
      return success([], 200, origin);
    }
    return error(dbError.message, 500, undefined, origin);
  }
  return success(data || [], 200, origin);
}

// ── Router ──────────────────────────────────────────────────────────
serve(
  withAuth(async ({ req, user }) => {
    const origin = req.headers.get("Origin");

    // Reports require manager+ role
    if (!["owner", "manager"].includes(user.role)) {
      return error("Manager+ role required for reports", 403, undefined, origin);
    }

    if (req.method !== "GET") {
      return error("Method not allowed", 405, undefined, origin);
    }

    const url = new URL(req.url);
    const type = url.searchParams.get("type");

    switch (type) {
      case "daily-summary":
        return dailySummary(req, user);
      case "hourly-pattern":
        return hourlyPattern(req, user);
      case "top-products":
        return topProducts(req, user);
      case "staff-summary":
        return staffSummary(req, user);
      case "category-breakdown":
        return categoryBreakdown(req, user);
      default:
        return error(
          "Unknown report type. Use: daily-summary, hourly-pattern, top-products, staff-summary, category-breakdown",
          400,
          undefined,
          origin,
        );
    }
  }),
);
