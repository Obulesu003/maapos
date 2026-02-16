/**
 * Floor Plans Edge Function
 *
 * Routes:
 *   GET  /floor-plans                        — List floor plans for outlet
 *   POST /floor-plans (action: "create")     — Create floor plan
 *   PUT  /floor-plans (action: "update-layout") — Update table positions on floor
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

// ── GET — List Floor Plans ──────────────────────────────────────────
async function listFloorPlans(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const db = getSupabase();

  const { data, error: dbError } = await db
    .from("floor_plans")
    .select("*, tables(id, number, status, x_position, y_position, width, height, shape, min_covers, max_covers)")
    .eq("outlet_id", user.outletId)
    .order("is_default", { ascending: false });

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data || [], 200, origin);
}

// ── POST — Create Floor Plan ────────────────────────────────────────
async function createFloorPlan(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  if (!["owner", "manager"].includes(user.role)) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    name: { required: true, type: "string", minLength: 1, maxLength: 100 },
    width: { type: "number", min: 200, max: 2000 },
    height: { type: "number", min: 200, max: 2000 },
    is_default: { type: "boolean" },
    background_image: { type: "string" },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  // If setting as default, unset other defaults
  if (body.is_default) {
    await db
      .from("floor_plans")
      .update({ is_default: false })
      .eq("outlet_id", user.outletId);
  }

  const { data, error: dbError } = await db
    .from("floor_plans")
    .insert({
      outlet_id: user.outletId,
      name: body.name,
      width: body.width || 800,
      height: body.height || 600,
      is_default: body.is_default || false,
      background_image: body.background_image || null,
    })
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data, 201, origin);
}

// ── PUT — Update Layout ─────────────────────────────────────────────
async function updateLayout(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  if (!["owner", "manager"].includes(user.role)) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    floor_id: { required: true, type: "uuid" },
    tables: { required: true, type: "array", minItems: 1 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();
  const results: { id: string; success: boolean }[] = [];

  for (const table of body.tables as any[]) {
    const { error: updateError } = await db
      .from("tables")
      .update({
        floor_id: body.floor_id,
        x_position: table.x_position ?? 0,
        y_position: table.y_position ?? 0,
        width: table.width ?? 80,
        height: table.height ?? 80,
        shape: table.shape ?? "square",
      })
      .eq("id", table.id);

    results.push({ id: table.id, success: !updateError });
  }

  return success({ updated: results.filter((r) => r.success).length, results }, 200, origin);
}

// ── Router ──────────────────────────────────────────────────────────
serve(
  withAuth(async ({ req, user }) => {
    const origin = req.headers.get("Origin");

    if (req.method === "GET") {
      return listFloorPlans(req, user);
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
          return createFloorPlan(req, user);
        case "update-layout":
          return updateLayout(req, user);
        default:
          return error(`Unknown action: ${action}`, 400, undefined, origin);
      }
    }

    return error("Method not allowed", 405, undefined, origin);
  }),
);
