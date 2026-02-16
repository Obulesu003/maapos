/**
 * Analytics Edge Function
 *
 * Routes:
 *   GET /analytics/dashboard  — Dashboard analytics (today's sales, orders, top products)
 *   GET /analytics/sales      — Sales analytics with date range filter
 *   GET /analytics/staff      — Staff performance metrics
 *   GET /analytics/inventory  — Inventory turnover and waste reports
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

/** Parse sub-path: /analytics/dashboard -> "dashboard" */
function getSubRoute(req: Request): string {
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/analytics/, "").split("/").filter(Boolean);
  return parts[0] || "";
}

/** Helper: calculate percentage change */
function calcChange(curr: number, prev: number): number {
  if (prev === 0) return 0;
  return Math.round(((curr - prev) / prev) * 100);
}

// ── GET /dashboard — Dashboard analytics ────────────────────────────

async function getDashboard(
  req: Request,
  outletId: string,
): Promise<Response> {
  const db = getSupabase();

  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(now);
  todayEnd.setHours(23, 59, 59, 999);

  const startIso = todayStart.toISOString();
  const endIso = todayEnd.toISOString();

  // Previous day for comparison
  const prevStart = new Date(todayStart);
  prevStart.setDate(prevStart.getDate() - 1);
  const prevEnd = new Date(todayEnd);
  prevEnd.setDate(prevEnd.getDate() - 1);

  // Fetch today's completed orders, previous day orders, and active tables in parallel
  const [ordersRes, prevOrdersRes, tablesRes] = await Promise.all([
    db
      .from("orders")
      .select("*, order_items(*)")
      .gte("created_at", startIso)
      .lte("created_at", endIso)
      .eq("status", "completed")
      .eq("outlet_id", outletId),
    db
      .from("orders")
      .select("total_amount, id")
      .gte("created_at", prevStart.toISOString())
      .lte("created_at", prevEnd.toISOString())
      .eq("status", "completed")
      .eq("outlet_id", outletId),
    db
      .from("tables")
      .select("id")
      .eq("status", "occupied")
      .eq("outlet_id", outletId),
  ]);

  if (ordersRes.error) return error(ordersRes.error.message, 500);

  const orders = ordersRes.data || [];
  const prevOrders = prevOrdersRes.data || [];

  const totalSales = orders.reduce((sum, o) => sum + (o.total_amount || 0), 0);
  const totalOrders = orders.length;
  const avgOrderValue = totalOrders > 0 ? Math.round(totalSales / totalOrders) : 0;
  const activeTables = tablesRes.data?.length || 0;

  const prevSales = prevOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0);
  const prevCount = prevOrders.length;
  const prevAvg = prevCount > 0 ? Math.round(prevSales / prevCount) : 0;

  // Top products today
  const itemMap = new Map<string, number>();
  orders.forEach((o) => {
    (o.order_items || []).forEach((i: any) => {
      itemMap.set(
        i.product_name,
        (itemMap.get(i.product_name) || 0) + i.quantity,
      );
    });
  });

  const topProducts = Array.from(itemMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, quantity]) => ({ name, quantity }));

  // Hourly sales breakdown
  const hourlyMap = new Map<number, number>();
  orders.forEach((o) => {
    const hour = new Date(o.created_at).getHours();
    hourlyMap.set(hour, (hourlyMap.get(hour) || 0) + (o.total_amount || 0));
  });

  const hourlySales = Array.from(hourlyMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([h, value]) => ({
      label:
        h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`,
      value,
    }));

  // Payment method breakdown
  const methodMap = new Map<string, number>();
  orders.forEach((o) => {
    const method = o.payment_method || "Cash";
    methodMap.set(method, (methodMap.get(method) || 0) + 1);
  });

  const paymentMethods = Array.from(methodMap.entries()).map(
    ([label, value], i) => ({
      label,
      value,
      color: ["#6366f1", "#10b981", "#f59e0b", "#ec4899"][i % 4],
    }),
  );

  return success({
    todaySales: totalSales,
    ordersToday: totalOrders,
    avgOrderValue,
    activeTables,
    topProducts,
    hourlySales:
      hourlySales.length > 0 ? hourlySales : [{ label: "No Data", value: 0 }],
    paymentMethods,
    comparisons: {
      sales: calcChange(totalSales, prevSales),
      orders: calcChange(totalOrders, prevCount),
      avgValue: calcChange(avgOrderValue, prevAvg),
    },
  });
}

// ── GET /sales — Sales analytics with date range ────────────────────

async function getSalesAnalytics(
  req: Request,
  outletId: string,
): Promise<Response> {
  const url = new URL(req.url);
  const period = url.searchParams.get("period") || "today";
  const customStart = url.searchParams.get("start");
  const customEnd = url.searchParams.get("end");

  const now = new Date();
  let startDate = new Date();
  let endDate = new Date();
  endDate.setHours(23, 59, 59, 999);

  if (period === "custom" && customStart && customEnd) {
    startDate = new Date(customStart);
    endDate = new Date(customEnd);
    endDate.setHours(23, 59, 59, 999);
  } else if (period === "today") {
    startDate.setHours(0, 0, 0, 0);
  } else if (period === "week") {
    startDate.setDate(now.getDate() - 7);
    startDate.setHours(0, 0, 0, 0);
  } else if (period === "month") {
    startDate.setDate(1);
    startDate.setHours(0, 0, 0, 0);
  }

  const startIso = startDate.toISOString();
  const endIso = endDate.toISOString();

  // Previous period for comparison
  const duration = endDate.getTime() - startDate.getTime();
  const prevStart = new Date(startDate.getTime() - duration);
  const prevEnd = new Date(endDate.getTime() - duration);

  const db = getSupabase();

  const [ordersRes, prevOrdersRes, staffRes] = await Promise.all([
    db
      .from("orders")
      .select("*, order_items(*)")
      .gte("created_at", startIso)
      .lte("created_at", endIso)
      .eq("status", "completed")
      .eq("outlet_id", outletId),
    db
      .from("orders")
      .select("total_amount, id")
      .gte("created_at", prevStart.toISOString())
      .lte("created_at", prevEnd.toISOString())
      .eq("status", "completed")
      .eq("outlet_id", outletId),
    db.from("staff").select("id, name").eq("outlet_id", outletId),
  ]);

  if (ordersRes.error) return error(ordersRes.error.message, 500);

  const orders = ordersRes.data || [];
  const prevOrders = prevOrdersRes.data || [];
  const staffMap = new Map(
    (staffRes.data || []).map((s: any) => [s.id, s.name]),
  );

  // Aggregate metrics
  const totalSales = orders.reduce((sum, o) => sum + (o.total_amount || 0), 0);
  const totalTax = orders.reduce((sum, o) => sum + (o.tax_amount || 0), 0);
  const totalDiscount = orders.reduce(
    (sum, o) => sum + (o.discount_amount || 0),
    0,
  );
  const totalOrders = orders.length;
  const avgOrderValue =
    totalOrders > 0 ? Math.round(totalSales / totalOrders) : 0;

  const prevSales = prevOrders.reduce(
    (sum, o) => sum + (o.total_amount || 0),
    0,
  );
  const prevCount = prevOrders.length;
  const prevAvg = prevCount > 0 ? Math.round(prevSales / prevCount) : 0;

  // Hourly breakdown
  const hourlyMap = new Map<number, number>();
  orders.forEach((o) => {
    const hour = new Date(o.created_at).getHours();
    hourlyMap.set(hour, (hourlyMap.get(hour) || 0) + (o.total_amount || 0));
  });

  const hourlySales = Array.from(hourlyMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([h, value]) => ({
      label:
        h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`,
      value,
    }));

  // Payment methods
  const methodMap = new Map<string, number>();
  orders.forEach((o) => {
    const method = o.payment_method || "Cash";
    methodMap.set(method, (methodMap.get(method) || 0) + 1);
  });

  const paymentMethods = Array.from(methodMap.entries()).map(
    ([label, value], i) => ({
      label,
      value,
      color: ["#6366f1", "#10b981", "#f59e0b", "#ec4899"][i % 4],
    }),
  );

  // Top items
  const itemMap = new Map<string, number>();
  orders.forEach((o) => {
    (o.order_items || []).forEach((i: any) => {
      itemMap.set(
        i.product_name,
        (itemMap.get(i.product_name) || 0) + i.quantity,
      );
    });
  });

  const topItems = Array.from(itemMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([label, value]) => ({ label, value }));

  // Staff performance
  const staffPerfMap = new Map<string, { orders: number; sales: number }>();
  orders.forEach((o) => {
    const name = staffMap.get(o.staff_id) || "Unknown";
    const curr = staffPerfMap.get(name) || { orders: 0, sales: 0 };
    curr.orders += 1;
    curr.sales += o.total_amount || 0;
    staffPerfMap.set(name, curr);
  });

  const staffPerformance = Array.from(staffPerfMap.entries())
    .map(([name, stats]) => ({ name, ...stats }))
    .sort((a, b) => b.sales - a.sales)
    .slice(0, 5);

  return success({
    period,
    startDate: startIso,
    endDate: endIso,
    todaySales: totalSales,
    grossSales: totalSales + totalDiscount,
    netSales: totalSales - totalTax,
    totalTax,
    totalDiscount,
    ordersToday: totalOrders,
    avgOrderValue,
    hourlySales:
      hourlySales.length > 0 ? hourlySales : [{ label: "No Data", value: 0 }],
    paymentMethods,
    topItems,
    staffPerformance,
    comparisons: {
      sales: calcChange(totalSales, prevSales),
      orders: calcChange(totalOrders, prevCount),
      avgValue: calcChange(avgOrderValue, prevAvg),
    },
  });
}

// ── GET /staff — Staff performance metrics ──────────────────────────

async function getStaffAnalytics(
  req: Request,
  outletId: string,
): Promise<Response> {
  const url = new URL(req.url);
  const period = url.searchParams.get("period") || "today";
  const customStart = url.searchParams.get("start");
  const customEnd = url.searchParams.get("end");

  const now = new Date();
  let startDate = new Date();
  let endDate = new Date();
  endDate.setHours(23, 59, 59, 999);

  if (period === "custom" && customStart && customEnd) {
    startDate = new Date(customStart);
    endDate = new Date(customEnd);
    endDate.setHours(23, 59, 59, 999);
  } else if (period === "today") {
    startDate.setHours(0, 0, 0, 0);
  } else if (period === "week") {
    startDate.setDate(now.getDate() - 7);
    startDate.setHours(0, 0, 0, 0);
  } else if (period === "month") {
    startDate.setDate(1);
    startDate.setHours(0, 0, 0, 0);
  }

  const db = getSupabase();

  // Fetch staff list and completed orders for the period
  const [staffRes, ordersRes] = await Promise.all([
    db.from("staff").select("id, name, role").eq("outlet_id", outletId).eq("is_active", true),
    db
      .from("orders")
      .select("staff_id, total_amount, created_at, order_items(quantity)")
      .gte("created_at", startDate.toISOString())
      .lte("created_at", endDate.toISOString())
      .eq("status", "completed")
      .eq("outlet_id", outletId),
  ]);

  if (staffRes.error) return error(staffRes.error.message, 500);
  if (ordersRes.error) return error(ordersRes.error.message, 500);

  const staffList = staffRes.data || [];
  const orders = ordersRes.data || [];

  // Build performance map
  const perfMap = new Map<
    string,
    {
      name: string;
      role: string;
      orders: number;
      sales: number;
      itemsSold: number;
    }
  >();

  // Initialize all staff
  for (const s of staffList) {
    perfMap.set(s.id, {
      name: s.name,
      role: s.role,
      orders: 0,
      sales: 0,
      itemsSold: 0,
    });
  }

  // Aggregate order data
  for (const o of orders) {
    const entry = perfMap.get(o.staff_id);
    if (entry) {
      entry.orders += 1;
      entry.sales += o.total_amount || 0;
      entry.itemsSold += (o.order_items || []).reduce(
        (sum: number, i: any) => sum + (i.quantity || 0),
        0,
      );
    }
  }

  const staffPerformance = Array.from(perfMap.values())
    .sort((a, b) => b.sales - a.sales)
    .map((s) => ({
      ...s,
      avgOrderValue: s.orders > 0 ? Math.round(s.sales / s.orders) : 0,
    }));

  return success({
    period,
    staffCount: staffList.length,
    totalOrders: orders.length,
    totalSales: orders.reduce((sum, o) => sum + (o.total_amount || 0), 0),
    staff: staffPerformance,
  });
}

// ── GET /inventory — Inventory turnover and waste reports ───────────

async function getInventoryAnalytics(
  req: Request,
  outletId: string,
): Promise<Response> {
  const url = new URL(req.url);
  const days = parseInt(url.searchParams.get("days") || "30", 10);

  const db = getSupabase();
  const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  // Fetch stock items and recent history
  const [stockRes, wastageRes, salesHistoryRes] = await Promise.all([
    db
      .from("stock_items")
      .select("id, name, current_stock, cost_price, sell_price, min_stock, category")
      .eq("is_active", true),
    db
      .from("inventory_transactions")
      .select("stock_item_id, quantity, created_at, stock_items(name)")
      .eq("type", "wastage")
      .gte("created_at", cutoffDate),
    db
      .from("stock_history")
      .select("stock_item_id, quantity_change, created_at, stock_items(name)")
      .eq("action_type", "sale")
      .gte("created_at", cutoffDate),
  ]);

  const items = stockRes.data || [];
  const wastageData = wastageRes.data || [];

  // Stock valuation
  const totalItems = items.length;
  const totalStockValueCost = items.reduce(
    (sum, i) => sum + i.current_stock * (i.cost_price || 0),
    0,
  );
  const totalStockValueRetail = items.reduce(
    (sum, i) => sum + i.current_stock * (i.sell_price || 0),
    0,
  );
  const potentialProfit = totalStockValueRetail - totalStockValueCost;
  const lowStockCount = items.filter(
    (i) => i.current_stock <= (i.min_stock || 0),
  ).length;

  // Wastage summary
  const wastageByItem: Record<string, { name: string; total: number }> = {};
  for (const w of wastageData) {
    const id = w.stock_item_id;
    if (!wastageByItem[id]) {
      wastageByItem[id] = {
        name: (w as any).stock_items?.name || "Unknown",
        total: 0,
      };
    }
    wastageByItem[id].total += Math.abs(w.quantity);
  }

  const topWastage = Object.values(wastageByItem)
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  const totalWastageQty = Object.values(wastageByItem).reduce(
    (sum, w) => sum + w.total,
    0,
  );

  // Sales/movement data (from stock_history if available)
  const salesData = salesHistoryRes.data || [];
  const salesByItem: Record<string, { name: string; total: number }> = {};
  for (const s of salesData) {
    const id = s.stock_item_id;
    if (!salesByItem[id]) {
      salesByItem[id] = {
        name: (s as any).stock_items?.name || "Unknown",
        total: 0,
      };
    }
    salesByItem[id].total += Math.abs(s.quantity_change);
  }

  const topSellers = Object.values(salesByItem)
    .sort((a, b) => b.total - a.total)
    .slice(0, 10)
    .map((s) => ({ name: s.name, soldCount: s.total }));

  // Slow movers: items with no sales activity
  const itemsWithSales = new Set(Object.keys(salesByItem));
  const slowMovers = items
    .filter((i) => !itemsWithSales.has(i.id))
    .map((i) => ({ name: i.name, currentStock: i.current_stock }))
    .slice(0, 10);

  // Daily consumption (last 7 days)
  const consumptionByDay: { date: string; quantity: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const dateStr = date.toISOString().split("T")[0];
    const nextDate = new Date(date.getTime() + 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0];

    const dayTotal = salesData
      .filter(
        (s) =>
          s.created_at >= dateStr && s.created_at < nextDate,
      )
      .reduce((sum, s) => sum + Math.abs(s.quantity_change), 0);

    consumptionByDay.push({ date: dateStr, quantity: dayTotal });
  }

  // Stock by category
  const categoryMap = new Map<
    string,
    { count: number; value: number; lowStock: number }
  >();
  for (const item of items) {
    const cat = item.category || "Uncategorized";
    const entry = categoryMap.get(cat) || {
      count: 0,
      value: 0,
      lowStock: 0,
    };
    entry.count += 1;
    entry.value += item.current_stock * (item.sell_price || 0);
    if (item.current_stock <= (item.min_stock || 0)) entry.lowStock += 1;
    categoryMap.set(cat, entry);
  }

  const stockByCategory = Array.from(categoryMap.entries()).map(
    ([category, stats]) => ({
      category,
      ...stats,
    }),
  );

  return success({
    period: `${days} days`,
    totalItems,
    totalStockValueCost: Math.round(totalStockValueCost),
    totalStockValueRetail: Math.round(totalStockValueRetail),
    potentialProfit: Math.round(potentialProfit),
    lowStockCount,
    totalWastageQty,
    topWastage,
    topSellers,
    slowMovers,
    consumptionByDay,
    stockByCategory,
  });
}

// ── Main Router ─────────────────────────────────────────────────────

const handler = withAuth(async (req: Request, user: AuthUser) => {
  if (req.method !== "GET") {
    return error("Analytics endpoints only support GET requests.", 405);
  }

  const route = getSubRoute(req);

  try {
    switch (route) {
      case "dashboard":
        return await getDashboard(req, user.outletId);
      case "sales":
        return await getSalesAnalytics(req, user.outletId);
      case "staff":
        return await getStaffAnalytics(req, user.outletId);
      case "inventory":
        return await getInventoryAnalytics(req, user.outletId);
      default:
        return error(
          `Unknown analytics route: /analytics/${route}. Available: dashboard, sales, staff, inventory`,
          404,
        );
    }
  } catch (e) {
    console.error("[analytics] Unhandled error:", e);
    return error("Internal server error.", 500);
  }
});

serve(async (req: Request) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  return handler(req);
});
