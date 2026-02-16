/**
 * Menu Edge Function
 *
 * Routes:
 *   GET  /menu?action=schedules&product_id=X  — Get schedules for product
 *   POST /menu (action: "set-schedule")        — Set menu schedule
 *   GET  /menu?action=combos                   — List active combos
 *   POST /menu (action: "create-combo")        — Create combo deal
 *   PUT  /menu (action: "update-combo")        — Update combo
 *   GET  /menu?action=allergens&product_id=X   — Get allergens for product
 *   POST /menu (action: "set-allergens")       — Set product allergens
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

// ── GET handlers ────────────────────────────────────────────────────

async function getSchedules(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const productId = url.searchParams.get("product_id");

  const db = getSupabase();
  let query = db
    .from("menu_schedules")
    .select("*")
    .eq("outlet_id", user.outletId)
    .order("day_of_week");

  if (productId) query = query.eq("product_id", productId);

  const { data, error: dbError } = await query;
  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data || [], 200, origin);
}

async function getCombos(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const db = getSupabase();

  const { data, error: dbError } = await db
    .from("combos")
    .select("*, combo_items(*, product:products(id, name, price, image_url))")
    .eq("outlet_id", user.outletId)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data || [], 200, origin);
}

async function getAllergens(req: Request, _user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const productId = url.searchParams.get("product_id");

  if (!productId) return error("product_id is required", 400, undefined, origin);

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("product_allergens")
    .select("*")
    .eq("product_id", productId);

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data || [], 200, origin);
}

// ── POST handlers ───────────────────────────────────────────────────

async function setSchedule(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  if (!["owner", "manager"].includes(user.role)) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    product_id: { required: true, type: "uuid" },
    day_of_week: { required: true, type: "number", min: 0, max: 6 },
    start_time: { required: true, type: "string" },
    end_time: { required: true, type: "string" },
    is_active: { type: "boolean" },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  // Upsert: remove existing schedule for same product/day, then insert
  await db
    .from("menu_schedules")
    .delete()
    .eq("outlet_id", user.outletId)
    .eq("product_id", body.product_id)
    .eq("day_of_week", body.day_of_week);

  const { data, error: dbError } = await db
    .from("menu_schedules")
    .insert({
      outlet_id: user.outletId,
      product_id: body.product_id,
      day_of_week: body.day_of_week,
      start_time: body.start_time,
      end_time: body.end_time,
      is_active: body.is_active !== false,
    })
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data, 201, origin);
}

async function createCombo(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  if (!["owner", "manager"].includes(user.role)) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    name: { required: true, type: "string", minLength: 1, maxLength: 100 },
    description: { type: "string", maxLength: 500 },
    combo_price: { required: true, type: "number", min: 0.01 },
    items: { required: true, type: "array", minItems: 2 },
    image_url: { type: "string" },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  const { data: combo, error: comboError } = await db
    .from("combos")
    .insert({
      outlet_id: user.outletId,
      name: body.name,
      description: body.description,
      combo_price: body.combo_price,
      image_url: body.image_url,
    })
    .select()
    .single();

  if (comboError) return error(comboError.message, 500, undefined, origin);

  // Insert combo items
  const items = (body.items as any[]).map((item) => ({
    combo_id: combo.id,
    product_id: item.product_id,
    quantity: item.quantity || 1,
  }));

  const { error: itemsError } = await db.from("combo_items").insert(items);
  if (itemsError) return error(itemsError.message, 500, undefined, origin);

  return success(combo, 201, origin);
}

async function updateCombo(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  if (!["owner", "manager"].includes(user.role)) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    combo_id: { required: true, type: "uuid" },
    name: { type: "string", maxLength: 100 },
    combo_price: { type: "number", min: 0.01 },
    is_active: { type: "boolean" },
    description: { type: "string" },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();
  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.combo_price !== undefined) updates.combo_price = body.combo_price;
  if (body.is_active !== undefined) updates.is_active = body.is_active;
  if (body.description !== undefined) updates.description = body.description;

  const { data, error: dbError } = await db
    .from("combos")
    .update(updates)
    .eq("id", body.combo_id)
    .eq("outlet_id", user.outletId)
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  if (!data) return error("Combo not found", 404, undefined, origin);
  return success(data, 200, origin);
}

async function setAllergens(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  if (!["owner", "manager"].includes(user.role)) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    product_id: { required: true, type: "uuid" },
    allergens: { required: true, type: "array" },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  // Replace all allergens for this product
  await db.from("product_allergens").delete().eq("product_id", body.product_id);

  if ((body.allergens as any[]).length > 0) {
    const rows = (body.allergens as any[]).map((a) => ({
      product_id: body.product_id,
      allergen: a.allergen,
      severity: a.severity || "contains",
    }));
    const { error: insertError } = await db.from("product_allergens").insert(rows);
    if (insertError) return error(insertError.message, 500, undefined, origin);
  }

  return success({ product_id: body.product_id, count: (body.allergens as any[]).length }, 200, origin);
}

// ── Router ──────────────────────────────────────────────────────────
serve(
  withAuth(async ({ req, user }) => {
    const origin = req.headers.get("Origin");
    const url = new URL(req.url);
    const action = url.searchParams.get("action");

    if (req.method === "GET") {
      switch (action) {
        case "schedules":
          return getSchedules(req, user);
        case "combos":
          return getCombos(req, user);
        case "allergens":
          return getAllergens(req, user);
        default:
          return error("Unknown action. Use: schedules, combos, allergens", 400, undefined, origin);
      }
    }

    if (req.method === "POST" || req.method === "PUT") {
      const clone = req.clone();
      let body: Record<string, unknown>;
      try {
        body = await clone.json();
      } catch {
        return error("Invalid JSON body", 400, undefined, origin);
      }

      const postAction = body.action as string;
      switch (postAction) {
        case "set-schedule":
          return setSchedule(req, user);
        case "create-combo":
          return createCombo(req, user);
        case "update-combo":
          return updateCombo(req, user);
        case "set-allergens":
          return setAllergens(req, user);
        default:
          return error(`Unknown action: ${postAction}`, 400, undefined, origin);
      }
    }

    return error("Method not allowed", 405, undefined, origin);
  }),
);
