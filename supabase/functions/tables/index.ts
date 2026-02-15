// supabase/functions/tables/index.ts
// Tables Edge Function
// Handles: GET /, PUT /:id/status

import { serve } from "https://deno.land/std@0.208.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";
import { withAuth, getUser } from "../_shared/auth.ts";
import { validateBody } from "../_shared/validate.ts";
import { success, error } from "../_shared/response.ts";
import { corsHeaders, handleCors } from "../_shared/cors.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const VALID_TABLE_STATUSES = ["vacant", "occupied", "reserved", "dirty"];

function getSupabase() {
  return createClient(supabaseUrl, supabaseServiceKey);
}

/**
 * Parse route segments.
 * /tables => {}
 * /tables/:id/status => { id, action: "status" }
 */
function parseRoute(url: URL): { id?: string; action?: string } {
  const parts = url.pathname.split("/").filter(Boolean);
  // parts[0] = "tables"
  if (parts.length >= 3 && parts[2] === "status") {
    return { id: parts[1], action: "status" };
  }
  if (parts.length >= 2) {
    return { id: parts[1] };
  }
  return {};
}

/** GET / — List tables for outlet with current status */
async function listTables(outletId: string): Promise<Response> {
  const db = getSupabase();

  const { data, error: dbError } = await db
    .from("tables")
    .select("*")
    .eq("outlet_id", outletId)
    .order("name", { ascending: true });

  if (dbError) {
    return error(dbError.message, 500);
  }

  const tables = (data || []).map((t: any) => ({
    id: t.id,
    number: t.name,
    name: t.name,
    capacity: t.capacity,
    status: t.status,
    currentOrderId: t.current_order_id,
    section: t.section,
  }));

  return success(tables);
}

/** PUT /:id/status — Update table status */
async function updateTableStatus(
  req: Request,
  tableId: string,
  outletId: string,
): Promise<Response> {
  const body = await validateBody(req, {
    required: ["status"],
  });

  if (body instanceof Response) return body;

  const newStatus = body.status;

  if (!VALID_TABLE_STATUSES.includes(newStatus)) {
    return error(
      `Invalid status "${newStatus}". Must be one of: ${VALID_TABLE_STATUSES.join(", ")}`,
      400,
    );
  }

  const db = getSupabase();

  // Build update payload
  const updates: Record<string, any> = { status: newStatus };

  // If setting to vacant, clear the current order reference
  if (newStatus === "vacant") {
    updates.current_order_id = null;
  }

  const { data: updated, error: updateErr } = await db
    .from("tables")
    .update(updates)
    .eq("id", tableId)
    .eq("outlet_id", outletId)
    .select()
    .single();

  if (updateErr) {
    if (updateErr.code === "PGRST116") {
      return error("Table not found.", 404);
    }
    return error(updateErr.message, 500);
  }

  return success({
    id: updated.id,
    number: updated.name,
    name: updated.name,
    capacity: updated.capacity,
    status: updated.status,
    currentOrderId: updated.current_order_id,
    section: updated.section,
  });
}

serve(
  withAuth(async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") {
      return handleCors(req);
    }

    const url = new URL(req.url);
    const { id, action } = parseRoute(url);
    const user = getUser(req);
    const { outletId } = user;

    try {
      // GET / — list all tables
      if (req.method === "GET" && !id) {
        return await listTables(outletId);
      }

      // PUT /:id/status — update table status
      if (req.method === "PUT" && id && action === "status") {
        return await updateTableStatus(req, id, outletId);
      }

      // PUT /:id without /status — not supported, guide user
      if (req.method === "PUT" && id && !action) {
        return error("Use PUT /:id/status to update table status.", 400);
      }

      return error(`${req.method} ${url.pathname} not found.`, 404);
    } catch (e) {
      console.error("[tables] Unhandled error:", e);
      return error("Internal server error.", 500);
    }
  }),
);
