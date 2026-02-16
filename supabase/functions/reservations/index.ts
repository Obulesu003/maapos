/**
 * Reservations Edge Function
 *
 * Routes:
 *   GET    /reservations?date=YYYY-MM-DD  — List reservations for date
 *   POST   /reservations (action: "create") — Create reservation with conflict check
 *   PUT    /reservations (action: "update-status") — Update reservation status
 *   DELETE /reservations?id=X             — Cancel reservation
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

// ── GET — List Reservations ─────────────────────────────────────────
async function listReservations(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const date = url.searchParams.get("date");
  const status = url.searchParams.get("status");
  const page = parseInt(url.searchParams.get("page") || "1");
  const limit = Math.min(parseInt(url.searchParams.get("limit") || "50"), 100);
  const offset = (page - 1) * limit;

  const db = getSupabase();
  let query = db
    .from("reservations")
    .select("*", { count: "exact" })
    .eq("outlet_id", user.outletId)
    .order("reservation_date")
    .order("reservation_time")
    .range(offset, offset + limit - 1);

  if (date) query = query.eq("reservation_date", date);
  if (status) query = query.eq("status", status);

  const { data, error: dbError, count } = await query;
  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success({ reservations: data || [], total: count || 0, page, limit }, 200, origin);
}

// ── POST — Create Reservation ───────────────────────────────────────
async function createReservation(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const { valid, errors, data: body } = await validateBody(req, {
    table_id: { type: "uuid" },
    customer_name: { required: true, type: "string", minLength: 1, maxLength: 100 },
    customer_phone: { type: "string", maxLength: 20 },
    party_size: { required: true, type: "number", min: 1, max: 50 },
    reservation_date: { required: true, type: "string" },
    reservation_time: { required: true, type: "string" },
    duration_minutes: { type: "number", min: 15, max: 480 },
    notes: { type: "string", maxLength: 500 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();
  const duration = (body.duration_minutes as number) || 90;

  // Check for time overlap on same table if table_id provided
  if (body.table_id) {
    const { data: conflicts } = await db
      .from("reservations")
      .select("id, reservation_time, duration_minutes, customer_name")
      .eq("outlet_id", user.outletId)
      .eq("table_id", body.table_id)
      .eq("reservation_date", body.reservation_date)
      .in("status", ["confirmed", "seated"]);

    if (conflicts && conflicts.length > 0) {
      const reqStart = timeToMinutes(body.reservation_time as string);
      const reqEnd = reqStart + duration;

      for (const existing of conflicts) {
        const exStart = timeToMinutes(existing.reservation_time);
        const exEnd = exStart + (existing.duration_minutes || 90);

        if (reqStart < exEnd && reqEnd > exStart) {
          return error(
            `Time conflict with reservation for ${existing.customer_name} at ${existing.reservation_time}`,
            409,
            undefined,
            origin,
          );
        }
      }
    }
  }

  const { data, error: dbError } = await db
    .from("reservations")
    .insert({
      outlet_id: user.outletId,
      table_id: body.table_id || null,
      customer_name: body.customer_name,
      customer_phone: body.customer_phone || null,
      party_size: body.party_size,
      reservation_date: body.reservation_date,
      reservation_time: body.reservation_time,
      duration_minutes: duration,
      notes: body.notes || null,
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
    reservation_id: { required: true, type: "uuid" },
    status: {
      required: true,
      type: "string",
      enum: ["confirmed", "seated", "completed", "cancelled", "no_show"],
    },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("reservations")
    .update({ status: body.status })
    .eq("id", body.reservation_id)
    .eq("outlet_id", user.outletId)
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  if (!data) return error("Reservation not found", 404, undefined, origin);

  // If seated, mark table as occupied
  if (body.status === "seated" && data.table_id) {
    await db
      .from("tables")
      .update({ status: "occupied" })
      .eq("id", data.table_id);
  }

  // If completed/cancelled, free the table
  if ((body.status === "completed" || body.status === "cancelled" || body.status === "no_show") && data.table_id) {
    await db
      .from("tables")
      .update({ status: "free" })
      .eq("id", data.table_id);
  }

  return success(data, 200, origin);
}

// ── DELETE — Cancel Reservation ─────────────────────────────────────
async function cancelReservation(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const id = url.searchParams.get("id");

  if (!id) return error("id query parameter required", 400, undefined, origin);

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("reservations")
    .update({ status: "cancelled" })
    .eq("id", id)
    .eq("outlet_id", user.outletId)
    .in("status", ["confirmed"])
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  if (!data) return error("Reservation not found or already seated/completed", 404, undefined, origin);
  return success(data, 200, origin);
}

// ── Helpers ─────────────────────────────────────────────────────────
function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + (m || 0);
}

// ── Router ──────────────────────────────────────────────────────────
serve(
  withAuth(async ({ req, user }) => {
    const origin = req.headers.get("Origin");

    if (req.method === "GET") {
      return listReservations(req, user);
    }

    if (req.method === "DELETE") {
      return cancelReservation(req, user);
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
        case "create":
          return createReservation(req, user);
        case "update-status":
          return updateStatus(req, user);
        default:
          return error(`Unknown action: ${action}`, 400, undefined, origin);
      }
    }

    return error("Method not allowed", 405, undefined, origin);
  }),
);
