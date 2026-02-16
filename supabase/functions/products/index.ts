// supabase/functions/products/index.ts
// Products CRUD Edge Function
// Handles: GET /, POST /, PUT /:id, DELETE /:id

import { serve } from "https://deno.land/std@0.208.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";
import { withAuth, getUser } from "../_shared/auth.ts";
import { validateBody } from "../_shared/validate.ts";
import { success, error } from "../_shared/response.ts";
import { corsHeaders, handleCors } from "../_shared/cors.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function getSupabase() {
  return createClient(supabaseUrl, supabaseServiceKey);
}

/** Parse route: returns { id } or {} */
function parseRoute(url: URL): { id?: string } {
  // URL pattern: /products or /products/:id
  const parts = url.pathname.split("/").filter(Boolean);
  // parts[0] = "products", parts[1] = id (optional)
  if (parts.length >= 2) {
    return { id: parts[1] };
  }
  return {};
}

/** GET / — List products for outlet (with category, modifiers, station assignments) */
async function listProducts(outletId: string): Promise<Response> {
  const db = getSupabase();

  const { data, error: dbError } = await db
    .from("products")
    .select("*, categories(name)")
    .eq("outlet_id", outletId)
    .neq("is_archived", true)
    .order("sort_order", { ascending: true });

  if (dbError) {
    return error(dbError.message, 500);
  }

  // Fetch modifier links for all products in one query
  const productIds = data.map((p: any) => p.id);
  let modifierMap: Record<string, any[]> = {};

  if (productIds.length > 0) {
    const { data: modLinks } = await db
      .from("product_modifiers")
      .select(`
        product_id,
        group_id,
        modifier_groups (
          id, name, min_select, max_select,
          modifier_options ( id, group_id, name, price )
        )
      `)
      .in("product_id", productIds);

    if (modLinks) {
      for (const link of modLinks) {
        const pid = link.product_id;
        if (!modifierMap[pid]) modifierMap[pid] = [];
        const g = (link as any).modifier_groups;
        if (g) {
          modifierMap[pid].push({
            id: g.id,
            name: g.name,
            minSelect: g.min_select,
            maxSelect: g.max_select,
            options: (g.modifier_options || []).map((o: any) => ({
              id: o.id,
              groupId: o.group_id,
              name: o.name,
              price: parseFloat(o.price),
            })),
          });
        }
      }
    }
  }

  const products = data.map((p: any) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    price: parseFloat(p.price),
    categoryId: p.category_id,
    categoryName: p.categories?.name ?? null,
    isVeg: p.is_veg,
    isAvailable: p.is_available,
    kitchenStation: p.kitchen_station,
    imageUrl: p.image_url,
    pricePerPiece: p.price_per_piece || 0,
    piecesPerPack: p.pieces_per_pack || 1,
    nightSurcharge: parseFloat(p.night_surcharge_rs || "0"),
    packVariations: p.pack_variations || [],
    modifiers: modifierMap[p.id] || [],
  }));

  return success(products);
}

/** POST / — Create product (manager+ role required) */
async function createProduct(
  req: Request,
  outletId: string,
  role: string,
): Promise<Response> {
  // Role check: manager+ required
  if (!["manager", "admin", "super_admin", "org_admin"].includes(role)) {
    return error("Insufficient permissions. Manager role or above required.", 403);
  }

  const body = await validateBody(req, {
    required: ["name", "price"],
    optional: [
      "category_id", "is_veg", "kitchen_station", "description",
      "image_url", "price_per_piece", "pieces_per_pack", "night_surcharge_rs",
      "sort_order", "pack_variations", "is_available",
    ],
  });

  if (body instanceof Response) return body;

  // Validate price >= 0
  if (typeof body.price !== "number" || body.price < 0) {
    return error("Price must be a non-negative number.", 400);
  }

  // Validate name not empty
  if (!body.name || typeof body.name !== "string" || body.name.trim() === "") {
    return error("Product name is required.", 400);
  }

  const db = getSupabase();

  // Validate category_id exists if provided
  if (body.category_id) {
    const { data: cat } = await db
      .from("categories")
      .select("id")
      .eq("id", body.category_id)
      .eq("outlet_id", outletId)
      .maybeSingle();

    if (!cat) {
      return error("Category not found or does not belong to this outlet.", 400);
    }
  }

  // Check for duplicate name within outlet
  const { data: existing } = await db
    .from("products")
    .select("id")
    .eq("outlet_id", outletId)
    .ilike("name", body.name.trim())
    .neq("is_archived", true)
    .maybeSingle();

  if (existing) {
    return error(`Product with name "${body.name}" already exists.`, 409);
  }

  const insertData: Record<string, any> = {
    name: body.name.trim(),
    price: body.price,
    outlet_id: outletId,
    category_id: body.category_id || null,
    is_veg: body.is_veg ?? true,
    kitchen_station: body.kitchen_station || "hot",
    description: body.description || null,
    image_url: body.image_url || null,
    price_per_piece: body.price_per_piece || null,
    pieces_per_pack: body.pieces_per_pack || 1,
    night_surcharge_rs: body.night_surcharge_rs || 0,
    sort_order: body.sort_order || 99,
    pack_variations: body.pack_variations || [],
    is_available: body.is_available ?? true,
    is_archived: false,
  };

  const { data: newProd, error: insertErr } = await db
    .from("products")
    .insert(insertData)
    .select()
    .single();

  if (insertErr) {
    return error(insertErr.message, 500);
  }

  return success({
    id: newProd.id,
    name: newProd.name,
    price: parseFloat(newProd.price),
    categoryId: newProd.category_id,
    isVeg: newProd.is_veg,
    isAvailable: newProd.is_available,
    kitchenStation: newProd.kitchen_station,
    imageUrl: newProd.image_url,
    pricePerPiece: newProd.price_per_piece,
    piecesPerPack: newProd.pieces_per_pack,
    nightSurcharge: parseFloat(newProd.night_surcharge_rs || "0"),
  }, 201);
}

/** PUT /:id — Update product (manager+ role required) */
async function updateProduct(
  req: Request,
  productId: string,
  outletId: string,
  role: string,
): Promise<Response> {
  if (!["manager", "admin", "super_admin", "org_admin"].includes(role)) {
    return error("Insufficient permissions. Manager role or above required.", 403);
  }

  const body = await validateBody(req, {
    optional: [
      "name", "price", "category_id", "is_veg", "is_available",
      "kitchen_station", "description", "image_url", "price_per_piece",
      "pieces_per_pack", "night_surcharge_rs", "sort_order", "pack_variations",
    ],
  });

  if (body instanceof Response) return body;

  // Validate price if provided
  if (body.price !== undefined && (typeof body.price !== "number" || body.price < 0)) {
    return error("Price must be a non-negative number.", 400);
  }

  // Validate category_id if provided
  const db = getSupabase();

  if (body.category_id) {
    const { data: cat } = await db
      .from("categories")
      .select("id")
      .eq("id", body.category_id)
      .eq("outlet_id", outletId)
      .maybeSingle();

    if (!cat) {
      return error("Category not found or does not belong to this outlet.", 400);
    }
  }

  // Build update payload — only include fields that were provided
  const updates: Record<string, any> = {};
  const allowedFields = [
    "name", "price", "category_id", "is_veg", "is_available",
    "kitchen_station", "description", "image_url", "price_per_piece",
    "pieces_per_pack", "night_surcharge_rs", "sort_order", "pack_variations",
  ];

  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      updates[field] = body[field];
    }
  }

  if (Object.keys(updates).length === 0) {
    return error("No fields to update.", 400);
  }

  const { data: updated, error: updateErr } = await db
    .from("products")
    .update(updates)
    .eq("id", productId)
    .eq("outlet_id", outletId)
    .select()
    .single();

  if (updateErr) {
    if (updateErr.code === "PGRST116") {
      return error("Product not found.", 404);
    }
    return error(updateErr.message, 500);
  }

  return success({
    id: updated.id,
    name: updated.name,
    price: parseFloat(updated.price),
    categoryId: updated.category_id,
    isVeg: updated.is_veg,
    isAvailable: updated.is_available,
    kitchenStation: updated.kitchen_station,
    imageUrl: updated.image_url,
    pricePerPiece: updated.price_per_piece,
    piecesPerPack: updated.pieces_per_pack,
    nightSurcharge: parseFloat(updated.night_surcharge_rs || "0"),
  });
}

/** DELETE /:id — Soft delete/archive product (manager+ role required) */
async function deleteProduct(
  productId: string,
  outletId: string,
  role: string,
): Promise<Response> {
  if (!["manager", "admin", "super_admin", "org_admin"].includes(role)) {
    return error("Insufficient permissions. Manager role or above required.", 403);
  }

  const db = getSupabase();

  const { error: updateErr, count } = await db
    .from("products")
    .update({ is_archived: true })
    .eq("id", productId)
    .eq("outlet_id", outletId);

  if (updateErr) {
    return error(updateErr.message, 500);
  }

  if (count === 0) {
    return error("Product not found.", 404);
  }

  return success({ deleted: true });
}

serve(
  withAuth(async (req: Request): Promise<Response> => {
    // Handle CORS preflight
    if (req.method === "OPTIONS") {
      return handleCors(req);
    }

    const url = new URL(req.url);
    const { id } = parseRoute(url);
    const user = getUser(req);
    const { outletId, role } = user;

    try {
      switch (req.method) {
        case "GET":
          return await listProducts(outletId);

        case "POST":
          if (id) return error("POST does not accept an ID in the URL.", 400);
          return await createProduct(req, outletId, role);

        case "PUT":
          if (!id) return error("PUT requires a product ID in the URL.", 400);
          return await updateProduct(req, id, outletId, role);

        case "DELETE":
          if (!id) return error("DELETE requires a product ID in the URL.", 400);
          return await deleteProduct(id, outletId, role);

        default:
          return error(`Method ${req.method} not allowed.`, 405);
      }
    } catch (e) {
      console.error("[products] Unhandled error:", e);
      return error("Internal server error.", 500);
    }
  }),
);
