/**
 * Shifts Edge Function
 *
 * Routes:
 *   GET  /shifts/active      — Get current active shift for outlet
 *   POST /shifts/open        — Open a new shift (opening_cash required)
 *   POST /shifts/:id/close   — Close a shift (closing_cash, actual_cash)
 *   GET  /shifts/history     — Shift history for outlet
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
  const path = url.pathname.replace(/^\/shifts/, "") || "/";
  return path;
}

// ── GET /active — Get Active Shift ───────────────────────────────────
async function getActiveShift(
  _req: Request,
  user: AuthUser,
): Promise<Response> {
  const supabase = getSupabase();

  const { data, error: queryError } = await supabase
    .from("shifts")
    .select("*, staff(name)")
    .eq("outlet_id", user.outletId)
    .eq("status", "open")
    .maybeSingle();

  if (queryError && queryError.code !== "PGRST116") {
    return error(queryError.message, 500);
  }

  if (!data) {
    return success(null);
  }

  return success({
    id: data.id,
    staffId: data.staff_id,
    staffName: data.staff?.name,
    outletId: data.outlet_id,
    openedAt: data.opened_at,
    openingCash: data.opening_cash,
    status: "open",
  });
}

// ── POST /open — Open Shift ──────────────────────────────────────────
async function openShift(req: Request, user: AuthUser): Promise<Response> {
  const { valid, errors, data: body } = await validateBody(req, {
    openingCash: { required: true, type: "number", min: 0 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors);

  const staffId = (body.staffId as string) || user.staffId;
  const outletId = (body.outletId as string) || user.outletId;
  const openingCash = body.openingCash as number;

  if (!outletId) {
    return error("outlet_id is required (from token or body)", 400);
  }

  const supabase = getSupabase();

  // Check if there's already an open shift for this outlet
  const { data: existing } = await supabase
    .from("shifts")
    .select("id")
    .eq("outlet_id", outletId)
    .eq("status", "open")
    .maybeSingle();

  if (existing) {
    return error(
      "There is already an open shift for this outlet. Close it first.",
      409,
    );
  }

  const { data: shift, error: insertError } = await supabase
    .from("shifts")
    .insert({
      staff_id: staffId,
      outlet_id: outletId,
      opening_cash: openingCash,
      status: "open",
      opened_at: new Date().toISOString(),
    })
    .select("*, staff(name)")
    .single();

  if (insertError) {
    return error(insertError.message, 500);
  }

  return success(
    {
      id: shift.id,
      staffId: shift.staff_id,
      staffName: shift.staff?.name,
      outletId: shift.outlet_id,
      openedAt: shift.opened_at,
      openingCash: shift.opening_cash,
      status: "open",
    },
    201,
  );
}

// ── POST /:id/close — Close Shift ───────────────────────────────────
async function closeShift(
  req: Request,
  _user: AuthUser,
  shiftId: string,
): Promise<Response> {
  const { valid, errors, data: body } = await validateBody(req, {
    closingCash: { required: true, type: "number", min: 0 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors);

  const closingCash = body.closingCash as number;
  const actualCash = (body.actualCash as number) ?? closingCash;

  const supabase = getSupabase();

  // Verify shift exists and is open
  const { data: existing, error: fetchError } = await supabase
    .from("shifts")
    .select("id, status")
    .eq("id", shiftId)
    .single();

  if (fetchError || !existing) {
    return error("Shift not found", 404);
  }

  if (existing.status !== "open") {
    return error("Shift is already closed", 409);
  }

  const { data: shift, error: updateError } = await supabase
    .from("shifts")
    .update({
      closing_cash: closingCash,
      actual_cash: actualCash,
      status: "closed",
      closed_at: new Date().toISOString(),
    })
    .eq("id", shiftId)
    .select("*, staff(name)")
    .single();

  if (updateError) {
    return error(updateError.message, 500);
  }

  return success({
    id: shift.id,
    staffId: shift.staff_id,
    staffName: shift.staff?.name,
    outletId: shift.outlet_id,
    openedAt: shift.opened_at,
    closedAt: shift.closed_at,
    openingCash: shift.opening_cash,
    closingCash: shift.closing_cash,
    actualCash: shift.actual_cash,
    status: "closed",
  });
}

// ── GET /history — Shift History ─────────────────────────────────────
async function getShiftHistory(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const url = new URL(req.url);
  const limit = parseInt(url.searchParams.get("limit") || "50", 10);
  const offset = parseInt(url.searchParams.get("offset") || "0", 10);

  const supabase = getSupabase();

  const { data, error: queryError } = await supabase
    .from("shifts")
    .select("*, staff(name)")
    .eq("outlet_id", user.outletId)
    .eq("status", "closed")
    .order("closed_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (queryError) {
    return error(queryError.message, 500);
  }

  const shifts = (data || []).map((s: Record<string, unknown>) => ({
    id: s.id,
    staffId: s.staff_id,
    staffName: (s.staff as Record<string, unknown>)?.name,
    outletId: s.outlet_id,
    openedAt: s.opened_at,
    closedAt: s.closed_at,
    openingCash: s.opening_cash,
    closingCash: s.closing_cash,
    actualCash: s.actual_cash,
    status: s.status,
  }));

  return success(shifts);
}

// ── Router ───────────────────────────────────────────────────────────
const handler = withAuth(async (req: Request, user: AuthUser) => {
  const subPath = getSubPath(req);
  const method = req.method;

  // GET /active — Get active shift
  if (method === "GET" && subPath === "/active") {
    return getActiveShift(req, user);
  }

  // POST /open — Open shift
  if (method === "POST" && subPath === "/open") {
    return openShift(req, user);
  }

  // GET /history — Shift history
  if (method === "GET" && subPath === "/history") {
    return getShiftHistory(req, user);
  }

  // POST /:id/close — Close shift
  const closeMatch = subPath.match(/^\/([a-f0-9-]+)\/close$/);
  if (method === "POST" && closeMatch) {
    return closeShift(req, user, closeMatch[1]);
  }

  return error(`Not found: ${method} ${subPath}`, 404);
});

serve(async (req: Request) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  return handler(req);
});
