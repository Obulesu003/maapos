/**
 * Orders Edge Function
 *
 * Routes:
 *   POST /orders              — Create order (wraps create_order_with_inventory RPC)
 *   GET  /orders              — List orders with filters
 *   GET  /orders/kds          — Active KDS orders (wraps get_active_shop_orders)
 *   PUT  /orders/kds/item     — Update KDS item status (wraps bump_kds_item)
 *   GET  /orders/kds/history  — KDS history (wraps get_kds_history_v2)
 *   POST /orders/kds/recall   — Recall completed order (wraps recall_kds_order)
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

/** Flatten validation errors record into a single message string. */
function flattenErrors(errors: Record<string, string[]>): string {
  return Object.values(errors).flat().join("; ");
}

/**
 * Parse the sub-path from the request URL.
 * e.g. /orders/kds/item -> "/kds/item"
 */
function getSubPath(req: Request): string {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/orders/, "") || "/";
  return path;
}

// ── POST / — Create Order ────────────────────────────────────────────
async function createOrder(req: Request, user: AuthUser): Promise<Response> {
  const { valid, errors, data: body } = await validateBody(req, {
    outletId: { required: true, type: "string" },
    staffId: { required: true, type: "string" },
    orderType: {
      required: true,
      type: "string",
      enum: ["dine_in", "takeaway", "delivery", "aggregator"],
    },
    items: { required: true, isArray: true, minItems: 1 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors);

  const outletId = body.outletId as string;
  const staffId = body.staffId as string;
  const orderType = body.orderType as string;
  const items = body.items as Array<Record<string, unknown>>;
  const tableId = (body.tableId as string) || null;
  const customerId = (body.customerId as string) || null;
  const guestPhone = (body.guestPhone as string) || null;
  const rawDiscount = Number(body.discountAmount) || 0;

  // Enforce outlet_id matches the authenticated user
  if (user.outletId && outletId !== user.outletId) {
    return error("outlet_id does not match authenticated user", 403);
  }

  // Validate each order item
  for (let idx = 0; idx < items.length; idx++) {
    const i = items[idx];
    const qty = Number(i.quantity);
    const price = Number(i.unitPrice);
    if (!i.productId || typeof i.productId !== "string") {
      return error(`Item ${idx}: productId is required`, 400);
    }
    if (!Number.isFinite(qty) || qty < 1) {
      return error(`Item ${idx}: quantity must be a positive number`, 400);
    }
    if (!Number.isFinite(price) || price < 0) {
      return error(`Item ${idx}: unitPrice must be a non-negative number`, 400);
    }
  }

  // Validate discount: must be non-negative
  if (!Number.isFinite(rawDiscount) || rawDiscount < 0) {
    return error("discountAmount must be a non-negative number", 400);
  }

  // Server-side calculation
  const mappedItems = items.map((i: Record<string, unknown>) => ({
    product_id: i.productId as string,
    product_name: String(i.productName || "").slice(0, 200),
    quantity: Number(i.quantity),
    unit_price: Number(i.unitPrice),
    total_price: Number(i.unitPrice) * Number(i.quantity),
    sale_unit: (i.saleUnit as string) || "piece",
    pieces_per_pack: (i.piecesPerPack as number) || null,
    variant_id: (i.variantId as string) || null,
  }));

  const subtotal = mappedItems.reduce((sum, i) => sum + i.total_price, 0);
  const tax = Math.round(subtotal * 0.05 * 100) / 100; // 5% GST

  // Night surcharge: apply if current hour is between 23:00 and 06:00
  let nightSurcharge = 0;
  const currentHour = new Date().getUTCHours();
  if (currentHour >= 23 || currentHour < 6) {
    nightSurcharge = items.reduce(
      (sum, i) =>
        sum + ((i.nightSurcharge as number) || 0) * (i.quantity as number),
      0,
    );
  }

  // Cap discount at subtotal + tax + nightSurcharge to prevent free orders
  const discountAmount = Math.min(rawDiscount, subtotal + tax + nightSurcharge);
  const total = subtotal + tax + nightSurcharge - discountAmount;

  if (total <= 0 && items.length > 0) {
    return error("Order total must be positive. Check discount amount.", 400);
  }

  const rpcParams = {
    p_outlet_id: outletId,
    p_table_id: tableId,
    p_staff_id: staffId,
    p_customer_id: customerId,
    p_order_type: orderType,
    p_subtotal: subtotal,
    p_tax: tax,
    p_total: total,
    p_payment_method: (body.paymentMethod as string) || "cash",
    p_items: mappedItems,
  };

  const supabase = getSupabase();
  const { data, error: rpcError } = await supabase.rpc(
    "create_order_with_inventory",
    rpcParams,
  );

  if (rpcError) {
    console.error("[createOrder] RPC error:", rpcError);
    return error(rpcError.message || "Failed to create order", 500);
  }

  // Link guest phone if provided
  if (guestPhone && data) {
    await supabase
      .from("orders")
      .update({ guest_phone: guestPhone })
      .eq("id", data);
  }

  return success(
    {
      orderId: data,
      orderNumber: 0, // Serial assigned by DB trigger
      subtotal,
      tax,
      nightSurcharge,
      discount: discountAmount,
      total: total,
    },
    201,
  );
}

// ── GET / — List Orders ──────────────────────────────────────────────
async function listOrders(req: Request, user: AuthUser): Promise<Response> {
  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const date = url.searchParams.get("date");
  const staffId = url.searchParams.get("staff_id");
  const limit = parseInt(url.searchParams.get("limit") || "50", 10);
  const offset = parseInt(url.searchParams.get("offset") || "0", 10);

  const supabase = getSupabase();
  let query = supabase
    .from("orders")
    .select("*, order_items(*)")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  // Always filter by outlet for security
  if (user.outletId) {
    query = query.eq("outlet_id", user.outletId);
  }

  if (status) query = query.eq("status", status);
  if (staffId) query = query.eq("staff_id", staffId);

  if (date) {
    const start = new Date(date);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setUTCHours(23, 59, 59, 999);
    query = query
      .gte("created_at", start.toISOString())
      .lte("created_at", end.toISOString());
  }

  const { data, error: queryError } = await query;

  if (queryError) {
    return error(queryError.message, 500);
  }

  const orders = (data || []).map((o: Record<string, unknown>) => ({
    id: o.id,
    orderNumber: o.order_number,
    tableId: o.table_id,
    customerId: o.customer_id,
    orderType: o.order_type,
    status: o.status,
    subtotal: parseFloat(String(o.subtotal || 0)),
    tax: parseFloat(String(o.tax || 0)),
    discount: parseFloat(String(o.discount_amount || 0)),
    total: parseFloat(String(o.total_amount || 0)),
    createdAt: o.created_at,
    items: ((o.order_items as Array<Record<string, unknown>>) || []).map(
      (i: Record<string, unknown>) => ({
        id: i.id,
        productName: i.product_name,
        quantity: i.quantity,
        unitPrice: i.unit_price,
        totalPrice: i.total_price,
        saleUnit: i.sale_unit,
      }),
    ),
  }));

  return success(orders);
}

// ── GET /kds — Active KDS Orders ─────────────────────────────────────
async function getKdsOrders(req: Request, user: AuthUser): Promise<Response> {
  const url = new URL(req.url);
  const station = url.searchParams.get("station");

  const supabase = getSupabase();
  const { data: rawOrders, error: rpcError } = await supabase.rpc(
    "get_active_shop_orders",
    { p_outlet_id: user.outletId || null },
  );

  if (rpcError) {
    console.error("[getKdsOrders] RPC error:", rpcError);
    return error(rpcError.message, 500);
  }

  if (!rawOrders || !Array.isArray(rawOrders)) {
    return success([]);
  }

  let orders = rawOrders.map((order: Record<string, unknown>) => ({
    id: order.id,
    orderNumber: order.orderNumber,
    tableNumber: order.tableNumber,
    createdAt: order.createdAt,
    status: order.status,
    priority: order.priority,
    items: ((order.items as Array<Record<string, unknown>>) || []).map(
      (item: Record<string, unknown>) => ({
        id: item.id,
        productName: item.productName,
        quantity: item.quantity,
        modifiers: item.modifiers || [],
        notes: item.notes,
        station: item.station,
        status: item.status,
      }),
    ),
  }));

  // Filter by station if provided
  if (station && station !== "all" && station !== "All Stations") {
    orders = orders
      .filter((o: Record<string, unknown>) =>
        ((o.items as Array<Record<string, unknown>>) || []).some(
          (i: Record<string, unknown>) => i.station === station,
        ),
      )
      .map((o: Record<string, unknown>) => ({
        ...o,
        items: ((o.items as Array<Record<string, unknown>>) || []).filter(
          (i: Record<string, unknown>) => i.station === station,
        ),
      }));
  }

  return success(orders);
}

// ── PUT /kds/item — Update KDS Item Status ───────────────────────────
async function updateKdsItemStatus(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const { valid, errors, data: body } = await validateBody(req, {
    orderId: { required: true, type: "string" },
    itemId: { required: true, type: "string" },
    status: {
      required: true,
      type: "string",
      enum: ["pending", "preparing", "ready", "served"],
    },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors);

  // Verify order belongs to user's outlet
  const supabase = getSupabase();
  const { data: orderCheck } = await supabase
    .from("orders")
    .select("id")
    .eq("id", body.orderId as string)
    .eq("outlet_id", user.outletId)
    .maybeSingle();

  if (!orderCheck) {
    return error("Order not found in your outlet", 404);
  }

  const { data, error: rpcError } = await supabase.rpc("bump_kds_item", {
    p_order_id: body.orderId as string,
    p_item_id: body.itemId as string,
    p_status: body.status as string,
  });

  if (rpcError) {
    console.error("[updateKdsItemStatus] RPC error:", rpcError);
    return error(rpcError.message, 500);
  }

  return success({ updated: true, result: data });
}

// ── GET /kds/history — KDS History ───────────────────────────────────
async function getKdsHistory(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const url = new URL(req.url);
  const rawLimit = parseInt(url.searchParams.get("limit") || "20", 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 100) : 20;

  const supabase = getSupabase();
  const { data, error: rpcError } = await supabase.rpc("get_kds_history_v2", {
    p_limit: limit,
    p_outlet_id: user.outletId || null,
  });

  if (rpcError) {
    console.error("[getKdsHistory] RPC error:", rpcError);
    return error(rpcError.message, 500);
  }

  if (!data || !Array.isArray(data)) {
    return success([]);
  }

  const orders = data.map((order: Record<string, unknown>) => ({
    id: order.id,
    orderNumber: order.orderNumber,
    tableNumber: order.tableNumber,
    createdAt: order.createdAt,
    status: order.status,
    priority: order.priority,
    items: ((order.items as Array<Record<string, unknown>>) || []).map(
      (item: Record<string, unknown>) => ({
        id: item.id,
        productName: item.productName,
        quantity: item.quantity,
        modifiers: item.modifiers || [],
        notes: item.notes,
        station: item.station,
        status: item.status,
      }),
    ),
  }));

  return success(orders);
}

// ── POST /kds/recall — Recall Order ──────────────────────────────────
async function recallKdsOrder(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const { valid, errors, data: body } = await validateBody(req, {
    orderId: { required: true, type: "string" },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors);

  // Verify order belongs to user's outlet
  const supabase = getSupabase();
  const { data: orderCheck } = await supabase
    .from("orders")
    .select("id")
    .eq("id", body.orderId as string)
    .eq("outlet_id", user.outletId)
    .maybeSingle();

  if (!orderCheck) {
    return error("Order not found in your outlet", 404);
  }

  const { error: rpcError } = await supabase.rpc("recall_kds_order", {
    p_order_id: body.orderId as string,
  });

  if (rpcError) {
    console.error("[recallKdsOrder] RPC error:", rpcError);
    return error(rpcError.message, 500);
  }

  return success({ recalled: true });
}

// ── Router ───────────────────────────────────────────────────────────
const handler = withAuth(async (req: Request, user: AuthUser) => {
  const subPath = getSubPath(req);
  const method = req.method;

  // POST / — Create order
  if (method === "POST" && subPath === "/") {
    return createOrder(req, user);
  }

  // GET / — List orders
  if (method === "GET" && subPath === "/") {
    return listOrders(req, user);
  }

  // GET /kds — Active KDS orders
  if (method === "GET" && subPath === "/kds") {
    return getKdsOrders(req, user);
  }

  // PUT /kds/item — Update KDS item status
  if (method === "PUT" && subPath === "/kds/item") {
    return updateKdsItemStatus(req, user);
  }

  // GET /kds/history — KDS history
  if (method === "GET" && subPath === "/kds/history") {
    return getKdsHistory(req, user);
  }

  // POST /kds/recall — Recall order
  if (method === "POST" && subPath === "/kds/recall") {
    return recallKdsOrder(req, user);
  }

  return error(`Not found: ${method} ${subPath}`, 404);
});

serve(async (req: Request) => {
  // Handle CORS preflight
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  return handler(req);
});
