/**
 * Audit Edge Function
 *
 * Routes:
 *   GET  /audit?entity_type=X&from=DATE&to=DATE&page=1&limit=50  — List audit logs
 *   GET  /audit?entity_id=X                                       — Get audit trail for entity
 *   POST /audit (action: "log")                                   — Create audit entry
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

// ── GET — List Audit Logs ───────────────────────────────────────────
async function listAuditLogs(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");

  // Only manager+ can view audit logs
  if (!["owner", "manager"].includes(user.role)) {
    return error("Manager+ role required to view audit logs", 403, undefined, origin);
  }

  const url = new URL(req.url);
  const entityType = url.searchParams.get("entity_type");
  const entityId = url.searchParams.get("entity_id");
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const action = url.searchParams.get("action");
  const page = parseInt(url.searchParams.get("page") || "1");
  const limit = Math.min(parseInt(url.searchParams.get("limit") || "50"), 100);
  const offset = (page - 1) * limit;

  const db = getSupabase();
  let query = db
    .from("audit_logs_v2")
    .select("*", { count: "exact" })
    .eq("outlet_id", user.outletId)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (entityType) query = query.eq("entity_type", entityType);
  if (entityId) query = query.eq("entity_id", entityId);
  if (action) query = query.eq("action", action);
  if (from) query = query.gte("created_at", from);
  if (to) query = query.lte("created_at", to);

  const { data, error: dbError, count } = await query;
  if (dbError) return error(dbError.message, 500, undefined, origin);

  return success({ logs: data || [], total: count || 0, page, limit }, 200, origin);
}

// ── POST — Create Audit Entry ───────────────────────────────────────
async function createAuditEntry(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const { valid, errors, data: body } = await validateBody(req, {
    entity_type: { required: true, type: "string", maxLength: 50 },
    entity_id: { type: "uuid" },
    action: {
      required: true,
      type: "string",
      enum: ["create", "update", "delete", "login", "logout", "void", "refund", "discount", "override"],
    },
    changes: { type: "object" },
    metadata: { type: "object" },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("audit_logs_v2")
    .insert({
      outlet_id: user.outletId,
      entity_type: body.entity_type,
      entity_id: body.entity_id || null,
      action: body.action,
      actor_id: user.userId,
      actor_name: user.name || null,
      actor_role: user.role,
      changes: body.changes || null,
      metadata: body.metadata || null,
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

    if (req.method === "GET") {
      return listAuditLogs(req, user);
    }

    if (req.method === "POST") {
      const clone = req.clone();
      let body: Record<string, unknown>;
      try {
        body = await clone.json();
      } catch {
        return error("Invalid JSON body", 400, undefined, origin);
      }

      const action = body.action as string;
      if (action === "log") {
        return createAuditEntry(req, user);
      }
      return error(`Unknown action: ${action}`, 400, undefined, origin);
    }

    return error("Method not allowed", 405, undefined, origin);
  }),
);
