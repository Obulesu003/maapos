/**
 * Payments Edge Function
 *
 * Routes:
 *   POST /payments (action: "initiate")  — Create payment, return gateway details
 *   POST /payments (action: "verify")    — Verify Razorpay webhook signature
 *   POST /payments (action: "refund")    — Mark payment as refunded
 *   POST /payments (action: "add-tip")   — Add tip to existing payment
 *   GET  /payments?order_id=X            — Get payments for an order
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

// ── Razorpay Signature Verification ─────────────────────────────────
async function verifyRazorpaySignature(
  body: string,
  signature: string,
  secret: string,
): Promise<boolean> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(body));
  const expected = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return expected === signature;
}

// ── POST — Initiate Payment ─────────────────────────────────────────
async function initiatePayment(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const origin = req.headers.get("Origin");
  const { valid, errors, data: body } = await validateBody(req, {
    order_id: { required: true, type: "uuid" },
    amount: { required: true, type: "number", min: 0.01 },
    method: {
      required: true,
      type: "string",
      enum: ["cash", "card", "upi", "wallet", "razorpay", "split"],
    },
    tip_amount: { type: "number", min: 0 },
    split_details: { type: "object" },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("payment_transactions")
    .insert({
      order_id: body.order_id,
      outlet_id: user.outletId,
      amount: body.amount,
      method: body.method,
      status: body.method === "cash" ? "completed" : "pending",
      tip_amount: body.tip_amount || 0,
      split_details: body.split_details || null,
      created_by: user.userId,
    })
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);

  // If Razorpay, create order via Razorpay API
  if (body.method === "razorpay") {
    const razorpayKey = Deno.env.get("RAZORPAY_KEY_ID");
    const razorpaySecret = Deno.env.get("RAZORPAY_KEY_SECRET");

    if (razorpayKey && razorpaySecret) {
      try {
        const rpRes = await fetch("https://api.razorpay.com/v1/orders", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization:
              "Basic " + btoa(`${razorpayKey}:${razorpaySecret}`),
          },
          body: JSON.stringify({
            amount: Math.round(body.amount * 100), // paise
            currency: "INR",
            receipt: data.id,
          }),
        });
        const rpData = await rpRes.json();

        // Update payment with gateway ref
        await db
          .from("payment_transactions")
          .update({
            gateway_ref: rpData.id,
            gateway_response: rpData,
            status: "processing",
          })
          .eq("id", data.id);

        return success(
          { payment: data, razorpay_order: rpData, key_id: razorpayKey },
          201,
          origin,
        );
      } catch (rpErr) {
        console.error("Razorpay order creation failed:", rpErr);
      }
    }
  }

  // For cash/card/upi, mark order as paid
  if (body.method === "cash" || body.method === "card" || body.method === "upi") {
    await db
      .from("orders")
      .update({ payment_status: "completed", payment_method: body.method })
      .eq("id", body.order_id);
  }

  return success(data, 201, origin);
}

// ── POST — Verify Payment (Razorpay Webhook) ───────────────────────
async function verifyPayment(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const origin = req.headers.get("Origin");
  const { valid, errors, data: body } = await validateBody(req, {
    payment_id: { required: true, type: "uuid" },
    razorpay_payment_id: { required: true, type: "string" },
    razorpay_order_id: { required: true, type: "string" },
    razorpay_signature: { required: true, type: "string" },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const secret = Deno.env.get("RAZORPAY_KEY_SECRET") || "";
  const signaturePayload = `${body.razorpay_order_id}|${body.razorpay_payment_id}`;
  const isValid = await verifyRazorpaySignature(
    signaturePayload,
    body.razorpay_signature as string,
    secret,
  );

  if (!isValid) return error("Invalid payment signature", 400, undefined, origin);

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("payment_transactions")
    .update({
      status: "completed",
      gateway_ref: body.razorpay_payment_id,
      gateway_response: {
        razorpay_payment_id: body.razorpay_payment_id,
        razorpay_order_id: body.razorpay_order_id,
        verified: true,
      },
    })
    .eq("id", body.payment_id)
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);

  // Update order payment status
  if (data) {
    await db
      .from("orders")
      .update({ payment_status: "completed", payment_method: "razorpay" })
      .eq("id", data.order_id);
  }

  return success(data, 200, origin);
}

// ── POST — Refund Payment ───────────────────────────────────────────
async function refundPayment(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const origin = req.headers.get("Origin");
  const { valid, errors, data: body } = await validateBody(req, {
    payment_id: { required: true, type: "uuid" },
    reason: { type: "string", maxLength: 500 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  // Only managers+ can refund
  if (!["owner", "manager"].includes(user.role)) {
    return error("Insufficient permissions for refund", 403, undefined, origin);
  }

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("payment_transactions")
    .update({
      status: "refunded",
      gateway_response: db.rpc ? undefined : { refund_reason: body.reason, refunded_by: user.userId },
    })
    .eq("id", body.payment_id)
    .eq("outlet_id", user.outletId)
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  if (!data) return error("Payment not found", 404, undefined, origin);

  return success(data, 200, origin);
}

// ── POST — Add Tip ──────────────────────────────────────────────────
async function addTip(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const { valid, errors, data: body } = await validateBody(req, {
    payment_id: { required: true, type: "uuid" },
    tip_amount: { required: true, type: "number", min: 0 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("payment_transactions")
    .update({ tip_amount: body.tip_amount })
    .eq("id", body.payment_id)
    .eq("outlet_id", user.outletId)
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  if (!data) return error("Payment not found", 404, undefined, origin);

  return success(data, 200, origin);
}

// ── GET — List Payments ─────────────────────────────────────────────
async function listPayments(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const orderId = url.searchParams.get("order_id");

  const db = getSupabase();
  let query = db
    .from("payment_transactions")
    .select("*")
    .eq("outlet_id", user.outletId)
    .order("created_at", { ascending: false });

  if (orderId) query = query.eq("order_id", orderId);

  const { data, error: dbError } = await query;

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data || [], 200, origin);
}

// ── Router ──────────────────────────────────────────────────────────
serve(
  withAuth(async ({ req, user }) => {
    const origin = req.headers.get("Origin");

    if (req.method === "GET") {
      return listPayments(req, user);
    }

    if (req.method === "POST") {
      // Clone request to peek at action
      const clone = req.clone();
      let body: Record<string, unknown>;
      try {
        body = await clone.json();
      } catch {
        return error("Invalid JSON body", 400, undefined, origin);
      }

      const action = body.action as string;

      switch (action) {
        case "initiate":
          return initiatePayment(req, user);
        case "verify":
          return verifyPayment(req, user);
        case "refund":
          return refundPayment(req, user);
        case "add-tip":
          return addTip(req, user);
        default:
          return error(`Unknown action: ${action}`, 400, undefined, origin);
      }
    }

    return error("Method not allowed", 405, undefined, origin);
  }),
);
