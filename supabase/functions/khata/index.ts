/**
 * Khata (Credit Ledger) Edge Function
 *
 * GET routes (via ?action= query param):
 *   ?action=dashboard                                — Outstanding totals, borrower & overdue counts
 *   ?action=ledger&customer_id=X&from=DATE&to=DATE   — Full transaction history for a customer
 *   ?action=overdue&days=7                            — Customers with credit older than N days
 *   ?action=customers                                  — All active customers with balances
 *   ?action=customer-credit&customer_id=X             — Credit limit & outstanding for a customer
 *
 * POST routes (via action in JSON body):
 *   action=borrow              — Record a borrow entry
 *   action=record-payment      — Record a payment (manager+)
 *   action=set-credit-limit    — Update credit settings (owner/manager)
 *   action=waive               — Write off an amount (owner only)
 *   action=send-reminder       — Send a WhatsApp reminder (manager+)
 *   action=set-reminder-schedule — Upsert reminder schedule (manager+)
 *   action=whatsapp-webhook    — Receive WhatsApp delivery status callbacks
 *
 * GET routes (additional):
 *   ?action=message-logs&customer_id=X  — WhatsApp message logs for a customer
 *   ?action=reminder-schedules          — List reminder schedules for outlet
 */

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { success, error } from "../_shared/response.ts";
import { withAuth, type AuthUser } from "../_shared/auth.ts";
import {
  sendWhatsAppMessage,
  formatReminderMessage,
} from "../_shared/whatsapp.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function getSupabase() {
  return createClient(supabaseUrl, supabaseServiceKey);
}

// ── Helpers ────────────────────────────────────────────────────────────

/**
 * Calculate a customer's outstanding balance from the append-only ledger.
 * Borrows add to balance; payments, adjustments, and waivers subtract.
 */
async function getOutstandingBalance(
  db: ReturnType<typeof getSupabase>,
  outletId: string,
  customerId: string,
): Promise<number> {
  const { data } = await db
    .from("khata_entries")
    .select("type, amount")
    .eq("outlet_id", outletId)
    .eq("customer_id", customerId);

  return (data || []).reduce((bal: number, entry: { type: string; amount: number }) => {
    return entry.type === "borrow" ? bal + Number(entry.amount) : bal - Number(entry.amount);
  }, 0);
}

/** Check whether the user's role is at least the given minimum. */
function hasRole(role: string, minimum: "owner" | "manager"): boolean {
  if (minimum === "owner") return role === "owner";
  return ["owner", "manager"].includes(role);
}

// ── GET: Dashboard ─────────────────────────────────────────────────────

async function dashboard(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const db = getSupabase();

  // Fetch all khata entries for the outlet
  const { data: entries, error: dbErr } = await db
    .from("khata_entries")
    .select("customer_id, type, amount, created_at")
    .eq("outlet_id", user.outletId);

  if (dbErr) return error(dbErr.message, 500, undefined, origin);

  // Build per-customer balances
  const balances = new Map<string, { outstanding: number; lastBorrow: string | null }>();
  for (const e of entries || []) {
    const cur = balances.get(e.customer_id) || { outstanding: 0, lastBorrow: null };
    if (e.type === "borrow") {
      cur.outstanding += Number(e.amount);
      if (!cur.lastBorrow || e.created_at > cur.lastBorrow) {
        cur.lastBorrow = e.created_at;
      }
    } else {
      cur.outstanding -= Number(e.amount);
    }
    balances.set(e.customer_id, cur);
  }

  let totalOutstanding = 0;
  let borrowerCount = 0;
  let overdueCount = 0;
  const now = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  for (const [, info] of balances) {
    if (info.outstanding > 0) {
      totalOutstanding += info.outstanding;
      borrowerCount++;
      if (info.lastBorrow && now - new Date(info.lastBorrow).getTime() > sevenDaysMs) {
        overdueCount++;
      }
    }
  }

  return success(
    {
      total_outstanding: Math.round(totalOutstanding * 100) / 100,
      borrower_count: borrowerCount,
      overdue_count: overdueCount,
    },
    200,
    origin,
  );
}

// ── GET: Ledger ────────────────────────────────────────────────────────

async function ledger(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const customerId = url.searchParams.get("customer_id");

  if (!customerId) return error("customer_id is required", 400, undefined, origin);

  const db = getSupabase();
  let query = db
    .from("khata_entries")
    .select("*, customers(name)")
    .eq("outlet_id", user.outletId)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });

  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  if (from) query = query.gte("created_at", from);
  if (to) query = query.lte("created_at", to);

  const { data, error: dbErr } = await query;
  if (dbErr) return error(dbErr.message, 500, undefined, origin);

  // Flatten the joined customer name
  const result = (data || []).map((row: any) => ({
    ...row,
    customer_name: row.customers?.name || null,
    customers: undefined,
  }));

  return success(result, 200, origin);
}

// ── GET: Overdue ───────────────────────────────────────────────────────

async function overdue(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const days = parseInt(url.searchParams.get("days") || "7");

  const db = getSupabase();

  // Fetch all entries for the outlet
  const { data: entries, error: dbErr } = await db
    .from("khata_entries")
    .select("customer_id, type, amount, created_at")
    .eq("outlet_id", user.outletId);

  if (dbErr) return error(dbErr.message, 500, undefined, origin);

  // Compute per-customer outstanding and last borrow date
  const customerMap = new Map<
    string,
    { outstanding: number; lastBorrow: string | null }
  >();
  for (const e of entries || []) {
    const cur = customerMap.get(e.customer_id) || { outstanding: 0, lastBorrow: null };
    if (e.type === "borrow") {
      cur.outstanding += Number(e.amount);
      if (!cur.lastBorrow || e.created_at > cur.lastBorrow) {
        cur.lastBorrow = e.created_at;
      }
    } else {
      cur.outstanding -= Number(e.amount);
    }
    customerMap.set(e.customer_id, cur);
  }

  const now = Date.now();
  const thresholdMs = days * 24 * 60 * 60 * 1000;

  // Filter to overdue customers
  const overdueIds: string[] = [];
  const overdueData = new Map<string, { outstanding: number; lastBorrow: string; daysOverdue: number }>();

  for (const [cid, info] of customerMap) {
    if (info.outstanding > 0 && info.lastBorrow) {
      const elapsed = now - new Date(info.lastBorrow).getTime();
      if (elapsed > thresholdMs) {
        overdueIds.push(cid);
        overdueData.set(cid, {
          outstanding: Math.round(info.outstanding * 100) / 100,
          lastBorrow: info.lastBorrow,
          daysOverdue: Math.floor(elapsed / (24 * 60 * 60 * 1000)),
        });
      }
    }
  }

  if (overdueIds.length === 0) return success([], 200, origin);

  // Fetch customer details
  const { data: customers } = await db
    .from("customers")
    .select("id, name, phone")
    .in("id", overdueIds);

  const result = (customers || []).map((c: any) => {
    const info = overdueData.get(c.id)!;
    return {
      customer_id: c.id,
      customer_name: c.name,
      phone: c.phone,
      outstanding: info.outstanding,
      last_borrow_date: info.lastBorrow,
      days_overdue: info.daysOverdue,
    };
  });

  return success(result, 200, origin);
}

// ── GET: All Customers ────────────────────────────────────────────────

async function allCustomers(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const db = getSupabase();

  // Fetch all active customers for the outlet
  const { data: custs, error: custErr } = await db
    .from("customers")
    .select("id, name, phone, credit_limit, credit_enabled, is_active")
    .eq("outlet_id", user.outletId)
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (custErr) return error(custErr.message, 500, undefined, origin);

  // Fetch all khata entries to compute per-customer outstanding & last borrow
  const { data: entries, error: entErr } = await db
    .from("khata_entries")
    .select("customer_id, type, amount, created_at")
    .eq("outlet_id", user.outletId);

  if (entErr) return error(entErr.message, 500, undefined, origin);

  // Build balance map
  const balanceMap = new Map<string, { outstanding: number; lastBorrow: string | null }>();
  for (const e of entries || []) {
    const cur = balanceMap.get(e.customer_id) || { outstanding: 0, lastBorrow: null };
    if (e.type === "borrow") {
      cur.outstanding += Number(e.amount);
      if (!cur.lastBorrow || e.created_at > cur.lastBorrow) {
        cur.lastBorrow = e.created_at;
      }
    } else {
      cur.outstanding -= Number(e.amount);
    }
    balanceMap.set(e.customer_id, cur);
  }

  const result = (custs || []).map((c: any) => {
    const info = balanceMap.get(c.id) || { outstanding: 0, lastBorrow: null };
    return {
      customer_id: c.id,
      customer_name: c.name,
      phone: c.phone || "",
      outstanding_balance: Math.round(info.outstanding * 100) / 100,
      credit_limit: Number(c.credit_limit) || 0,
      credit_enabled: c.credit_enabled ?? false,
      last_borrow_date: info.lastBorrow,
    };
  });

  return success(result, 200, origin);
}

// ── GET: Customer Credit ───────────────────────────────────────────────

async function customerCredit(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const customerId = url.searchParams.get("customer_id");

  if (!customerId) return error("customer_id is required", 400, undefined, origin);

  const db = getSupabase();

  const { data: customer, error: custErr } = await db
    .from("customers")
    .select("id, credit_limit, credit_enabled")
    .eq("id", customerId)
    .eq("outlet_id", user.outletId)
    .single();

  if (custErr) return error(custErr.message, 404, undefined, origin);

  const outstanding = await getOutstandingBalance(db, user.outletId, customerId);

  return success(
    {
      credit_limit: Number(customer.credit_limit),
      credit_enabled: customer.credit_enabled,
      outstanding_balance: Math.round(outstanding * 100) / 100,
    },
    200,
    origin,
  );
}

// ── POST: Borrow ───────────────────────────────────────────────────────

async function borrow(
  req: Request,
  user: AuthUser,
  body: Record<string, any>,
): Promise<Response> {
  const origin = req.headers.get("Origin");
  const { customer_id, order_id, amount } = body;

  if (!customer_id || !amount) {
    return error("customer_id and amount are required", 400, undefined, origin);
  }
  const numAmount = Number(amount);
  if (!Number.isFinite(numAmount) || numAmount <= 0) {
    return error("amount must be a positive number", 400, undefined, origin);
  }

  // Any authenticated staff can record a borrow at POS
  // (credit limit enforcement is handled by the DB function)

  const db = getSupabase();

  // Use atomic RPC that locks the customer row to prevent race conditions
  const { data: result, error: rpcErr } = await db.rpc("borrow_with_credit_check", {
    p_outlet_id: user.outletId,
    p_customer_id: customer_id,
    p_order_id: order_id || null,
    p_amount: numAmount,
    p_recorded_by: user.staffId || null,
  });

  if (rpcErr) {
    const msg = rpcErr.message || "Borrow failed";
    // Map known DB exceptions to appropriate HTTP status codes
    if (msg.includes("Customer not found")) {
      return error("Customer not found", 404, undefined, origin);
    }
    if (msg.includes("Credit is not enabled")) {
      return error(msg, 400, undefined, origin);
    }
    if (msg.includes("Exceeds credit limit")) {
      return error(msg, 400, undefined, origin);
    }
    return error(msg, 500, undefined, origin);
  }

  const entry = Array.isArray(result) ? result[0] : result;
  return success(entry, 201, origin);
}

// ── POST: Record Payment ───────────────────────────────────────────────

async function recordPayment(
  req: Request,
  user: AuthUser,
  body: Record<string, any>,
): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (!hasRole(user.role, "manager")) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { customer_id, amount, payment_method, notes } = body;

  if (!customer_id || !amount) {
    return error("customer_id and amount are required", 400, undefined, origin);
  }
  if (Number(amount) <= 0) {
    return error("amount must be positive", 400, undefined, origin);
  }

  const db = getSupabase();
  const outstanding = await getOutstandingBalance(db, user.outletId, customer_id);

  if (Number(amount) > outstanding) {
    return error(
      `Payment amount (${amount}) exceeds outstanding balance (${outstanding})`,
      400,
      undefined,
      origin,
    );
  }

  const balanceAfter = Math.round((outstanding - Number(amount)) * 100) / 100;

  const { data: entry, error: insertErr } = await db
    .from("khata_entries")
    .insert({
      outlet_id: user.outletId,
      customer_id,
      type: "payment",
      amount: Number(amount),
      balance_after: balanceAfter,
      payment_method: payment_method || null,
      notes: notes || null,
      recorded_by: user.staffId || null,
    })
    .select()
    .single();

  if (insertErr) return error(insertErr.message, 500, undefined, origin);

  return success(entry, 201, origin);
}

// ── POST: Set Credit Limit ─────────────────────────────────────────────

async function setCreditLimit(
  req: Request,
  user: AuthUser,
  body: Record<string, any>,
): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (!hasRole(user.role, "manager")) {
    return error("Owner/Manager role required", 403, undefined, origin);
  }

  const { customer_id, credit_limit, credit_enabled } = body;

  if (!customer_id) {
    return error("customer_id is required", 400, undefined, origin);
  }

  const db = getSupabase();
  const update: Record<string, any> = {};
  if (credit_limit !== undefined) update.credit_limit = Number(credit_limit);
  if (credit_enabled !== undefined) update.credit_enabled = credit_enabled;

  if (Object.keys(update).length === 0) {
    return error("Provide credit_limit and/or credit_enabled", 400, undefined, origin);
  }

  const { data, error: updateErr } = await db
    .from("customers")
    .update(update)
    .eq("id", customer_id)
    .eq("outlet_id", user.outletId)
    .select("id, credit_limit, credit_enabled")
    .single();

  if (updateErr) return error(updateErr.message, 500, undefined, origin);

  return success(data, 200, origin);
}

// ── POST: Waive ────────────────────────────────────────────────────────

async function waive(
  req: Request,
  user: AuthUser,
  body: Record<string, any>,
): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (!hasRole(user.role, "owner")) {
    return error("Owner role required", 403, undefined, origin);
  }

  const { customer_id, amount, notes } = body;

  if (!customer_id || !amount) {
    return error("customer_id and amount are required", 400, undefined, origin);
  }
  if (Number(amount) <= 0) {
    return error("amount must be positive", 400, undefined, origin);
  }

  const db = getSupabase();
  const outstanding = await getOutstandingBalance(db, user.outletId, customer_id);

  if (Number(amount) > outstanding) {
    return error(
      `Waiver amount (${amount}) exceeds outstanding balance (${outstanding})`,
      400,
      undefined,
      origin,
    );
  }

  const balanceAfter = Math.round((outstanding - Number(amount)) * 100) / 100;

  const { data: entry, error: insertErr } = await db
    .from("khata_entries")
    .insert({
      outlet_id: user.outletId,
      customer_id,
      type: "waiver",
      amount: Number(amount),
      balance_after: balanceAfter,
      notes: notes || null,
      recorded_by: user.staffId || null,
    })
    .select()
    .single();

  if (insertErr) return error(insertErr.message, 500, undefined, origin);

  return success(entry, 201, origin);
}

// ── POST: Send Reminder ────────────────────────────────────────────────

async function sendReminder(
  req: Request,
  user: AuthUser,
  body: Record<string, any>,
): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (!hasRole(user.role, "manager")) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { customer_id } = body;
  if (!customer_id) {
    return error("customer_id is required", 400, undefined, origin);
  }

  const db = getSupabase();

  // Look up customer details
  const { data: customer, error: custErr } = await db
    .from("customers")
    .select("id, name, phone")
    .eq("id", customer_id)
    .eq("outlet_id", user.outletId)
    .single();

  if (custErr) return error("Customer not found", 404, undefined, origin);
  if (!customer.phone) return error("Customer has no phone number", 400, undefined, origin);

  const outstanding = await getOutstandingBalance(db, user.outletId, customer_id);

  // Fetch outlet name for the reminder message
  const { data: outlet } = await db
    .from("outlets")
    .select("name")
    .eq("id", user.outletId)
    .single();

  const restaurantName = outlet?.name || "our restaurant";

  const messageBody = formatReminderMessage({
    customerName: customer.name,
    amount: outstanding,
    restaurantName,
  });

  // Attempt to send via WhatsApp Business API
  const waResult = await sendWhatsAppMessage({
    to: customer.phone,
    templateName: "payment_reminder",
    params: {
      customer_name: customer.name,
      amount: outstanding.toLocaleString("en-IN"),
      restaurant_name: restaurantName,
    },
  });

  const status = waResult.success ? "sent" : "failed";

  // Log to whatsapp_messages table
  const { data: msg, error: msgErr } = await db
    .from("whatsapp_messages")
    .insert({
      outlet_id: user.outletId,
      customer_id,
      phone: customer.phone,
      template_name: "payment_reminder",
      message_body: messageBody,
      status,
      provider_message_id: waResult.messageId || null,
      error_message: waResult.error || null,
      sent_at: waResult.success ? new Date().toISOString() : null,
    })
    .select()
    .single();

  if (msgErr) return error(msgErr.message, 500, undefined, origin);

  return success(
    {
      message_id: msg.id,
      phone: customer.phone,
      status,
      message_body: messageBody,
      provider_message_id: waResult.messageId || null,
      whatsapp_error: waResult.error || null,
    },
    201,
    origin,
  );
}

// ── GET: Message Logs ─────────────────────────────────────────────────

async function messageLogs(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const customerId = url.searchParams.get("customer_id");

  if (!customerId) return error("customer_id is required", 400, undefined, origin);

  const db = getSupabase();

  const { data, error: dbErr } = await db
    .from("whatsapp_messages")
    .select("*")
    .eq("outlet_id", user.outletId)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });

  if (dbErr) return error(dbErr.message, 500, undefined, origin);

  return success(data || [], 200, origin);
}

// ── GET: Reminder Schedules ───────────────────────────────────────────

async function reminderSchedules(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const db = getSupabase();

  const { data, error: dbErr } = await db
    .from("reminder_schedules")
    .select("*")
    .eq("outlet_id", user.outletId)
    .order("days_after_borrow", { ascending: true });

  if (dbErr) return error(dbErr.message, 500, undefined, origin);

  return success(data || [], 200, origin);
}

// ── POST: Set Reminder Schedule ───────────────────────────────────────

async function setReminderSchedule(
  req: Request,
  user: AuthUser,
  body: Record<string, any>,
): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (!hasRole(user.role, "manager")) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { days_after_borrow, template_name, is_active } = body;

  if (days_after_borrow === undefined || !template_name) {
    return error("days_after_borrow and template_name are required", 400, undefined, origin);
  }

  if (typeof days_after_borrow !== "number" || days_after_borrow < 1) {
    return error("days_after_borrow must be a positive integer", 400, undefined, origin);
  }

  const db = getSupabase();

  // Upsert: unique on (outlet_id, days_after_borrow)
  const { data, error: dbErr } = await db
    .from("reminder_schedules")
    .upsert(
      {
        outlet_id: user.outletId,
        days_after_borrow,
        template_name,
        is_active: is_active !== undefined ? is_active : true,
      },
      { onConflict: "outlet_id,days_after_borrow" },
    )
    .select()
    .single();

  if (dbErr) return error(dbErr.message, 500, undefined, origin);

  return success(data, 200, origin);
}

// ── WhatsApp Webhook HMAC Verification ───────────────────────────────

async function verifyWebhookSignature(req: Request, body: string): Promise<boolean> {
  const signature = req.headers.get("x-hub-signature-256");
  if (!signature) return false;

  const appSecret = Deno.env.get("WHATSAPP_APP_SECRET");
  if (!appSecret) {
    console.error("[Khata] WHATSAPP_APP_SECRET not configured — rejecting webhook");
    throw new Error("WHATSAPP_APP_SECRET not configured");
  }

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(appSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  const computed = "sha256=" + Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, "0")).join("");

  return signature === computed;
}

// ── POST: WhatsApp Webhook (no JWT — called by Meta) ─────────────────

async function whatsappWebhook(
  req: Request,
  body: Record<string, any>,
): Promise<Response> {
  const db = getSupabase();

  // Meta sends status updates in entry[].changes[].value.statuses[]
  const entries = body.entry || [];
  let updatedCount = 0;

  for (const entry of entries) {
    const changes = entry.changes || [];
    for (const change of changes) {
      const statuses = change.value?.statuses || [];
      for (const statusUpdate of statuses) {
        const providerMessageId = statusUpdate.id;
        const newStatus = statusUpdate.status; // sent, delivered, read, failed

        if (!providerMessageId || !newStatus) continue;

        // Map Meta status values to our status enum
        const statusMap: Record<string, string> = {
          sent: "sent",
          delivered: "delivered",
          read: "read",
          failed: "failed",
        };

        const mappedStatus = statusMap[newStatus];
        if (!mappedStatus) continue;

        const updateFields: Record<string, any> = {
          status: mappedStatus,
        };

        if (mappedStatus === "sent") {
          updateFields.sent_at = new Date().toISOString();
        } else if (mappedStatus === "delivered") {
          updateFields.delivered_at = new Date().toISOString();
        } else if (mappedStatus === "failed") {
          updateFields.error_message =
            statusUpdate.errors?.[0]?.title || "Delivery failed";
        }

        const { error: updateErr } = await db
          .from("whatsapp_messages")
          .update(updateFields)
          .eq("provider_message_id", providerMessageId);

        if (!updateErr) updatedCount++;
      }
    }
  }

  return success({ updated: updatedCount });
}

// ── GET: WhatsApp Webhook Verification (no JWT — called by Meta) ─────

function whatsappWebhookVerify(req: Request): Response {
  const url = new URL(req.url);
  const verifyToken = Deno.env.get("WHATSAPP_VERIFY_TOKEN");
  const hubMode = url.searchParams.get("hub.mode");
  const hubToken = url.searchParams.get("hub.verify_token");
  const hubChallenge = url.searchParams.get("hub.challenge");

  if (hubMode === "subscribe" && hubToken === verifyToken && hubChallenge) {
    return new Response(hubChallenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }
  return error("Webhook verification failed", 403);
}

// ── Router ─────────────────────────────────────────────────────────────

/** The main authenticated handler for all non-webhook routes. */
const authenticatedHandler = withAuth(async ({ req, user }) => {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);

  // ── GET routes ──
  if (req.method === "GET") {
    const action = url.searchParams.get("action");

    switch (action) {
      case "dashboard":
        return dashboard(req, user);
      case "ledger":
        return ledger(req, user);
      case "overdue":
        return overdue(req, user);
      case "customers":
        return allCustomers(req, user);
      case "customer-credit":
        return customerCredit(req, user);
      case "message-logs":
        return messageLogs(req, user);
      case "reminder-schedules":
        return reminderSchedules(req, user);
      default:
        return error(
          "Unknown action. Use: dashboard, ledger, overdue, customers, customer-credit, message-logs, reminder-schedules",
          400,
          undefined,
          origin,
        );
    }
  }

  // ── POST routes ──
  if (req.method === "POST") {
    let body: Record<string, any>;
    try {
      body = await req.json();
    } catch {
      return error("Invalid JSON body", 400, undefined, origin);
    }

    const action = body.action;

    switch (action) {
      case "borrow":
        return borrow(req, user, body);
      case "record-payment":
        return recordPayment(req, user, body);
      case "set-credit-limit":
        return setCreditLimit(req, user, body);
      case "waive":
        return waive(req, user, body);
      case "send-reminder":
        return sendReminder(req, user, body);
      case "set-reminder-schedule":
        return setReminderSchedule(req, user, body);
      default:
        return error(
          "Unknown action. Use: borrow, record-payment, set-credit-limit, waive, send-reminder, set-reminder-schedule",
          400,
          undefined,
          origin,
        );
    }
  }

  return error("Method not allowed", 405, undefined, origin);
});

serve(async (req: Request): Promise<Response> => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    const origin = req.headers.get("Origin");
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": origin || "*",
        "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-requested-with",
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  const url = new URL(req.url);
  const action = url.searchParams.get("action");

  // ── WhatsApp webhook routes bypass JWT auth ──
  // GET: Meta webhook verification (hub.mode=subscribe)
  if (req.method === "GET" && action === "whatsapp-webhook") {
    return whatsappWebhookVerify(req);
  }

  // POST: Meta webhook delivery status callbacks
  if (req.method === "POST") {
    // Read body as text first so we can verify the HMAC signature
    const bodyText = await req.text();

    let body: Record<string, any>;
    try {
      body = JSON.parse(bodyText);
    } catch {
      // Not valid JSON — fall through to authenticated handler
      // (will fail there too, but keeps error handling consistent)
      // We need to reconstruct the request since body was consumed
      const newReq = new Request(req.url, {
        method: req.method,
        headers: req.headers,
        body: bodyText,
      });
      return authenticatedHandler(newReq);
    }

    if (body.action === "whatsapp-webhook" || body.object === "whatsapp_business_account") {
      // Verify HMAC signature from Meta (throws if secret not configured)
      let isValid: boolean;
      try {
        isValid = await verifyWebhookSignature(req, bodyText);
      } catch (e: any) {
        if (e.message?.includes("WHATSAPP_APP_SECRET not configured")) {
          return error("Webhook endpoint not configured", 503);
        }
        throw e;
      }
      if (!isValid) {
        return error("Invalid webhook signature", 403);
      }
      return whatsappWebhook(req, body);
    }

    // For all other POST actions, reconstruct request and route through auth
    const newReq = new Request(req.url, {
      method: req.method,
      headers: req.headers,
      body: bodyText,
    });
    return authenticatedHandler(newReq);
  }

  // ── All other requests go through JWT auth ──
  return authenticatedHandler(req);
});
