/**
 * Recipes Edge Function
 *
 * Routes:
 *   GET  /recipes/product/:id  — Get recipe for a product (ingredients with quantities)
 *   POST /recipes/product/:id  — Save/update recipe for a product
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

/** Parse route: /recipes/product/:id */
function parseRoute(req: Request): { productId?: string } {
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/recipes/, "").split("/").filter(Boolean);
  // Expected: ["product", ":id"]
  if (parts.length >= 2 && parts[0] === "product") {
    return { productId: parts[1] };
  }
  return {};
}

// ── GET /product/:id — Get recipe for a product ─────────────────────

async function getProductRecipe(productId: string): Promise<Response> {
  const db = getSupabase();

  const { data, error: dbError } = await db
    .from("recipes")
    .select("id, quantity, stock_item_id, stock_items(name, unit)")
    .eq("product_id", productId);

  if (dbError) return error(dbError.message, 500);

  const ingredients = (data || []).map((r: any) => ({
    recipeId: r.id,
    ingredientId: r.stock_item_id,
    ingredientName: r.stock_items?.name || "Unknown",
    ingredientUnit: r.stock_items?.unit || "unit",
    quantity: parseFloat(r.quantity),
  }));

  return success({ productId, ingredients });
}

// ── POST /product/:id — Save/update recipe for a product ────────────

async function saveProductRecipe(
  req: Request,
  productId: string,
  user: AuthUser,
): Promise<Response> {
  if (!["manager", "admin", "super_admin", "org_admin"].includes(user.role)) {
    return error("Insufficient permissions. Manager role or above required.", 403);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    ingredients: { required: true, isArray: true },
  });

  if (!valid) return error(errors.join(", "), 400);

  const ingredients = body.ingredients as any[];

  // Validate each ingredient entry
  for (const ing of ingredients) {
    if (!ing.ingredientId || typeof ing.ingredientId !== "string") {
      return error("Each ingredient must have a valid ingredientId.", 400);
    }
    if (typeof ing.quantity !== "number" || ing.quantity <= 0) {
      return error("Each ingredient must have a positive quantity.", 400);
    }
  }

  const db = getSupabase();

  // Verify the product exists
  const { data: product } = await db
    .from("products")
    .select("id")
    .eq("id", productId)
    .maybeSingle();

  if (!product) {
    return error("Product not found.", 404);
  }

  // Verify all ingredient stock items exist
  const ingredientIds = ingredients.map((i) => i.ingredientId);
  const { data: existingItems } = await db
    .from("stock_items")
    .select("id")
    .in("id", ingredientIds);

  const existingIds = new Set((existingItems || []).map((i: any) => i.id));
  const missing = ingredientIds.filter((id: string) => !existingIds.has(id));

  if (missing.length > 0) {
    return error(`Stock items not found: ${missing.join(", ")}`, 400);
  }

  // Delete existing recipe entries for this product
  await db.from("recipes").delete().eq("product_id", productId);

  // Insert new recipe entries
  if (ingredients.length > 0) {
    const inserts = ingredients.map((i: any) => ({
      product_id: productId,
      ingredient_id: i.ingredientId,
      quantity: i.quantity,
    }));

    const { error: insertErr } = await db.from("recipes").insert(inserts);

    if (insertErr) return error(insertErr.message, 500);
  }

  return success({
    productId,
    ingredientCount: ingredients.length,
  });
}

// ── Main Router ─────────────────────────────────────────────────────

const handler = withAuth(async (req: Request, user: AuthUser) => {
  const { productId } = parseRoute(req);
  const method = req.method;

  try {
    if (!productId) {
      return error("Route requires /recipes/product/:id format.", 400);
    }

    if (method === "GET") {
      return await getProductRecipe(productId);
    }

    if (method === "POST") {
      return await saveProductRecipe(req, productId, user);
    }

    return error(`Method ${method} not allowed.`, 405);
  } catch (e) {
    console.error("[recipes] Unhandled error:", e);
    return error("Internal server error.", 500);
  }
});

serve(async (req: Request) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  return handler(req);
});
