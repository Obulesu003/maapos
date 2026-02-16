/**
 * Customers Edge Function
 *
 * Routes:
 *   GET  /customers/search?q=     — Search customers by phone or name
 *   POST /customers               — Create or update customer (upsert on phone)
 *   GET  /customers/:id/stats     — Customer statistics (visits, avg bill, loyalty)
 *   GET  /customers/guest?phone=  — Get guest profile by phone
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
 */
function getSubPath(req: Request): string {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/customers/, "") || "/";
  return path;
}

// ── GET /search?q= — Search Customers ────────────────────────────────
async function searchCustomers(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const url = new URL(req.url);
  const query = url.searchParams.get("q") || "";
  const limit = parseInt(url.searchParams.get("limit") || "50", 10);

  const supabase = getSupabase();

  let dbQuery = supabase
    .from("customers")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  // Filter by outlet for security
  if (user.outletId) {
    dbQuery = dbQuery.eq("outlet_id", user.outletId);
  }

  // Search by phone or name if query provided
  if (query) {
    dbQuery = dbQuery.or(`phone.ilike.%${query}%,name.ilike.%${query}%`);
  }

  const { data, error: queryError } = await dbQuery;

  if (queryError) {
    return error(queryError.message, 500);
  }

  const customers = (data || []).map((c: Record<string, unknown>) => ({
    id: c.id,
    name: c.name || "Unknown",
    phone: c.phone,
    email: c.email,
    loyaltyPoints: c.loyalty_points || 0,
    totalOrders: c.total_visits || 0,
    totalSpent: parseFloat(String(c.total_spent || "0")),
    lastOrderDate: c.last_visit,
    tier: c.tier || "Bronze",
    outletId: c.outlet_id,
  }));

  return success(customers);
}

// ── POST / — Create or Update Customer ───────────────────────────────
async function upsertCustomer(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const { valid, errors, data: body } = await validateBody(req, {
    phone: { required: true, type: "string", minLength: 10 },
    name: { required: true, type: "string", minLength: 1 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors);

  const phone = body.phone as string;
  const name = body.name as string;
  const outletId = (body.outletId as string) || user.outletId;

  const supabase = getSupabase();

  const { data, error: upsertError } = await supabase
    .from("customers")
    .upsert(
      {
        phone,
        name,
        outlet_id: outletId,
      },
      { onConflict: "phone" },
    )
    .select()
    .single();

  if (upsertError) {
    // Handle duplicate key: fetch existing
    if (upsertError.code === "23505") {
      const { data: existing, error: fetchError } = await supabase
        .from("customers")
        .select("*")
        .eq("phone", phone)
        .single();

      if (fetchError) return error(fetchError.message, 500);

      return success({
        id: existing.id,
        name: existing.name,
        phone: existing.phone,
        loyaltyPoints: existing.loyalty_points || 0,
        totalOrders: existing.total_visits || 0,
        totalSpent: parseFloat(String(existing.total_spent || "0")),
        tier: existing.tier || "Bronze",
        outletId: existing.outlet_id,
      });
    }

    return error(upsertError.message, 500);
  }

  return success(
    {
      id: data.id,
      name: data.name,
      phone: data.phone,
      loyaltyPoints: data.loyalty_points || 0,
      totalOrders: data.total_visits || 0,
      totalSpent: parseFloat(String(data.total_spent || "0")),
      tier: data.tier || "Bronze",
      outletId: data.outlet_id,
    },
    201,
  );
}

// ── GET /:id/stats — Customer Statistics ─────────────────────────────
async function getCustomerStats(
  _req: Request,
  _user: AuthUser,
  customerId: string,
): Promise<Response> {
  const supabase = getSupabase();

  const { data: orders, error: queryError } = await supabase
    .from("orders")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (queryError) {
    return error(queryError.message, 500);
  }

  if (!orders || orders.length === 0) {
    return success({
      totalVisits: 0,
      totalSpent: 0,
      averageBill: 0,
      lastVisit: null,
      visitsThisWeek: 0,
      visitsThisMonth: 0,
      preferredTime: "N/A",
      visitsByDay: {},
      visitsByHour: {},
      recentOrders: [],
    });
  }

  const now = new Date();
  const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  let totalSpent = 0;
  let visitsThisWeek = 0;
  let visitsThisMonth = 0;

  const timeSlots = { morning: 0, afternoon: 0, evening: 0 };
  const dayCounts: Record<string, number> = {
    Sun: 0,
    Mon: 0,
    Tue: 0,
    Wed: 0,
    Thu: 0,
    Fri: 0,
    Sat: 0,
  };
  const hourCounts: Record<string, number> = {};

  for (const order of orders) {
    const date = new Date(order.created_at);
    totalSpent += parseFloat(order.total_amount || 0);

    if (date >= oneWeekAgo) visitsThisWeek++;
    if (date >= startOfMonth) visitsThisMonth++;

    const hour = date.getHours();
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const dayName = days[date.getDay()];
    dayCounts[dayName] = (dayCounts[dayName] || 0) + 1;

    const hourLabel =
      hour === 0
        ? "12 AM"
        : hour < 12
          ? `${hour} AM`
          : hour === 12
            ? "12 PM"
            : `${hour - 12} PM`;
    hourCounts[hourLabel] = (hourCounts[hourLabel] || 0) + 1;

    if (hour < 12) timeSlots.morning++;
    else if (hour < 17) timeSlots.afternoon++;
    else timeSlots.evening++;
  }

  let preferredTime = "Evening";
  if (
    timeSlots.morning > timeSlots.afternoon &&
    timeSlots.morning > timeSlots.evening
  )
    preferredTime = "Morning";
  else if (
    timeSlots.afternoon > timeSlots.morning &&
    timeSlots.afternoon > timeSlots.evening
  )
    preferredTime = "Afternoon";

  const recentOrders = orders
    .slice(0, 5)
    .map((o: Record<string, unknown>) => ({
      id: o.id,
      orderNumber: o.order_number,
      date: o.created_at,
      total: parseFloat(String(o.total_amount || 0)),
      paymentMethod: o.payment_method || "cash",
    }));

  return success({
    totalVisits: orders.length,
    totalSpent: Math.round(totalSpent * 100) / 100,
    averageBill:
      orders.length > 0
        ? Math.round((totalSpent / orders.length) * 100) / 100
        : 0,
    lastVisit: orders[0]?.created_at || null,
    visitsThisWeek,
    visitsThisMonth,
    preferredTime,
    visitsByDay: dayCounts,
    visitsByHour: hourCounts,
    recentOrders,
  });
}

// ── GET /guest?phone= — Get Guest Profile ────────────────────────────
async function getGuestByPhone(
  req: Request,
  _user: AuthUser,
): Promise<Response> {
  const url = new URL(req.url);
  const phone = url.searchParams.get("phone");

  if (!phone) {
    return error("phone query parameter is required", 400);
  }

  const supabase = getSupabase();
  const { data, error: queryError } = await supabase
    .from("guest_profiles")
    .select("*")
    .eq("phone", phone)
    .maybeSingle();

  if (queryError) {
    return error(queryError.message, 500);
  }

  if (!data) {
    return success(null);
  }

  return success({
    phone: data.phone,
    name: data.name,
    address: data.address,
    totalOrders: data.total_orders,
    lastVisit: data.last_visit,
  });
}

// ── Router ───────────────────────────────────────────────────────────
const handler = withAuth(async (req: Request, user: AuthUser) => {
  const subPath = getSubPath(req);
  const method = req.method;

  // GET /search?q= — Search customers
  if (method === "GET" && subPath === "/search") {
    return searchCustomers(req, user);
  }

  // POST / — Create/update customer
  if (method === "POST" && subPath === "/") {
    return upsertCustomer(req, user);
  }

  // GET /guest?phone= — Get guest profile
  if (method === "GET" && subPath === "/guest") {
    return getGuestByPhone(req, user);
  }

  // GET /:id/stats — Customer statistics
  const statsMatch = subPath.match(/^\/([a-f0-9-]+)\/stats$/);
  if (method === "GET" && statsMatch) {
    return getCustomerStats(req, user, statsMatch[1]);
  }

  return error(`Not found: ${method} ${subPath}`, 404);
});

serve(async (req: Request) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  return handler(req);
});
