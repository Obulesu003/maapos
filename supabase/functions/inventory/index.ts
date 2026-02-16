/**
 * Inventory Edge Function
 *
 * Routes:
 *   GET    /inventory              — List stock items (paginated, with variants)
 *   POST   /inventory              — Create stock item (auto-sync cigarettes to menu)
 *   PUT    /inventory/:id          — Update stock item
 *   DELETE /inventory/:id          — Soft delete stock item
 *   POST   /inventory/:id/restock  — Restock with transaction logging
 *   POST   /inventory/:id/wastage  — Log wastage with reason and staff attribution
 *   GET    /inventory/:id/history  — Stock movement history for item
 *   PUT    /inventory/:id/adjust   — Manual stock adjustment with reason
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

/** Parse route: /inventory/:id/:action */
function parseRoute(req: Request): { id?: string; action?: string } {
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/inventory/, "").split("/").filter(Boolean);
  return {
    id: parts[0] || undefined,
    action: parts[1] || undefined,
  };
}

/** Parse pagination from query params */
function parsePagination(req: Request): { limit: number; offset: number } {
  const url = new URL(req.url);
  let limit = parseInt(url.searchParams.get("limit") || "50", 10);
  const offset = parseInt(url.searchParams.get("offset") || "0", 10);
  if (limit > 200) limit = 200;
  if (limit < 1) limit = 50;
  return { limit, offset: Math.max(0, offset) };
}

// ── GET / — List stock items (paginated, with variants) ─────────────

async function listStockItems(
  req: Request,
  outletId: string,
): Promise<Response> {
  const { limit, offset } = parsePagination(req);
  const url = new URL(req.url);
  const category = url.searchParams.get("category");
  const search = url.searchParams.get("search");
  const type = url.searchParams.get("type");

  const db = getSupabase();

  let query = db
    .from("stock_items")
    .select("*, variants:stock_variants(*)", { count: "exact" })
    .eq("is_active", true)
    .order("name", { ascending: true })
    .range(offset, offset + limit - 1);

  // Filter by outlet_id if the column exists on the table
  // Some schemas have outlet_id on stock_items, others don't
  query = query.eq("outlet_id", outletId);

  if (category) {
    query = query.eq("category", category);
  }
  if (type) {
    query = query.eq("type", type);
  }
  if (search) {
    query = query.ilike("name", `%${search}%`);
  }

  const { data, error: dbError, count } = await query;

  if (dbError) {
    // If outlet_id column doesn't exist, retry without it
    if (dbError.message?.includes("outlet_id")) {
      let retryQuery = db
        .from("stock_items")
        .select("*, variants:stock_variants(*)", { count: "exact" })
        .eq("is_active", true)
        .order("name", { ascending: true })
        .range(offset, offset + limit - 1);

      if (category) retryQuery = retryQuery.eq("category", category);
      if (type) retryQuery = retryQuery.eq("type", type);
      if (search) retryQuery = retryQuery.ilike("name", `%${search}%`);

      const { data: retryData, error: retryErr, count: retryCount } = await retryQuery;
      if (retryErr) return error(retryErr.message, 500);

      return success({
        items: mapStockItems(retryData || []),
        total: retryCount || 0,
        limit,
        offset,
      });
    }
    return error(dbError.message, 500);
  }

  return success({
    items: mapStockItems(data || []),
    total: count || 0,
    limit,
    offset,
  });
}

function mapStockItems(data: any[]) {
  return data.map((i: any) => ({
    id: i.id,
    name: i.name,
    category: i.category,
    currentStock: i.current_stock,
    minStock: i.min_stock,
    unit: i.unit,
    pricePerPiece: i.price_per_piece,
    piecesPerPack: i.pieces_per_pack,
    sellPrice: i.sell_price,
    costPrice: i.cost_price || 0,
    nightSurchargePct: i.night_surcharge_rs || 0,
    sku: i.sku,
    type: i.type || "sellable",
    status:
      i.current_stock <= (i.min_stock || 5) * 0.2
        ? "critical"
        : i.current_stock <= (i.min_stock || 5)
          ? "low"
          : "ok",
    variants:
      i.variants?.map((v: any) => ({
        id: v.id,
        stockItemId: v.stock_item_id,
        name: v.name,
        piecesPerPack: v.pieces_per_pack,
        sellPrice: v.sell_price,
        currentStock: v.current_stock,
        isActive: v.is_active,
      })) || [],
  }));
}

// ── POST / — Create stock item ──────────────────────────────────────

async function createStockItem(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  if (!["manager", "admin", "super_admin", "org_admin"].includes(user.role)) {
    return error("Insufficient permissions. Manager role or above required.", 403);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    name: { required: true, type: "string", minLength: 1 },
    category: { required: true, type: "string" },
    sellPrice: { required: true, type: "number", min: 0 },
  });

  if (!valid) return error(errors.join(", "), 400);

  const db = getSupabase();

  const dbData: Record<string, any> = {
    name: body.name,
    category: body.category,
    sell_price: body.sellPrice,
    cost_price: (body.costPrice as number) || 0,
    current_stock: (body.currentStock as number) || 0,
    price_per_piece: (body.pricePerPiece as number) || 0,
    pieces_per_pack: (body.piecesPerPack as number) || 1,
    min_stock: (body.minStock as number) || 5,
    night_surcharge_rs: (body.nightSurchargePct as number) || 0,
    sku: (body.sku as string) || null,
    unit: (body.unit as string) || "pc",
    type: (body.type as string) || "sellable",
    outlet_id: user.outletId,
  };

  const { data: item, error: insertErr } = await db
    .from("stock_items")
    .insert(dbData)
    .select()
    .single();

  if (insertErr) return error(insertErr.message, 500);

  // Create variants if provided
  let createdVariants: any[] = [];
  const variants = body.variants as any[] | undefined;
  if (variants && Array.isArray(variants) && variants.length > 0) {
    const variantsData = variants.map((v: any) => ({
      stock_item_id: item.id,
      name: v.name,
      pieces_per_pack: v.piecesPerPack || 1,
      sell_price: v.sellPrice || 0,
      current_stock: v.currentStock || 0,
    }));

    const { data: vData, error: vError } = await db
      .from("stock_variants")
      .insert(variantsData)
      .select();

    if (vError) {
      console.error("Failed to create variants:", vError);
    } else {
      createdVariants = vData || [];
    }
  }

  // Auto-sync cigarettes to menu
  const cigaretteCategories = [
    "cigarettes", "cigerretes", "cigarretes", "cigarette",
  ];
  const isCigaretteCat = cigaretteCategories.includes(
    ((body.category as string) || "").toLowerCase(),
  );

  if (isCigaretteCat) {
    try {
      await syncCigarettesToMenu(db, item, createdVariants, user.outletId);
    } catch (err) {
      console.error("Failed to sync cigarettes to menu:", err);
    }
  }

  return success({ item, variants: createdVariants }, 201);
}

/** Helper to auto-create menu products for cigarettes */
async function syncCigarettesToMenu(
  db: ReturnType<typeof getSupabase>,
  item: any,
  variants: any[],
  outletId: string,
) {
  // Get/create "Cigarettes" menu category
  let { data: cat } = await db
    .from("categories")
    .select("id")
    .ilike("name", "cigarette%")
    .maybeSingle();

  if (!cat) {
    const { data: newCat, error: catError } = await db
      .from("categories")
      .insert({ name: "Cigarettes", sort_order: 99 })
      .select("id")
      .single();

    if (catError) throw catError;
    cat = newCat;
  }

  // Build pack variations from variants
  const packVariations = (variants || []).map((v) => ({
    name: v.name.toLowerCase().includes("10") ? "10 Pack" : "20 Pack",
    price: v.sell_price,
    piecesPerPack: v.pieces_per_pack || 10,
  }));

  // Clean brand name
  const cleanName = item.name
    .replace(/ \d+ pack/i, "")
    .replace(/ pack of \d+/i, "")
    .replace(/ pack/i, "")
    .replace(/ \d+s/i, "")
    .trim();

  const productData = {
    name: cleanName,
    price: item.sell_price,
    category_id: cat!.id,
    is_available: true,
    outlet_id: outletId,
    kitchen_station: null,
    is_veg: true,
    price_per_piece: item.price_per_piece,
    pieces_per_pack: item.pieces_per_pack || 20,
    image_url: item.image_url,
    night_surcharge_rs: item.night_surcharge_rs || 0,
    pack_variations: packVariations,
  };

  const { data: existing } = await db
    .from("products")
    .select("id")
    .eq("name", cleanName)
    .maybeSingle();

  let prodId: string | undefined;
  if (existing) {
    await db.from("products").update(productData).eq("id", existing.id);
    prodId = existing.id;
  } else {
    const { data: prod } = await db
      .from("products")
      .insert(productData)
      .select("id")
      .single();
    prodId = prod?.id;
  }

  if (prodId) {
    const { data: existingRecipe } = await db
      .from("recipes")
      .select("id")
      .eq("product_id", prodId)
      .maybeSingle();

    if (!existingRecipe) {
      await db.from("recipes").insert({
        product_id: prodId,
        ingredient_id: item.id,
        quantity: 1,
      });
    }
  }

  // Cleanup old variant-specific cards
  if (variants && variants.length > 0) {
    const variantNames = variants.map((v) => `${item.name} ${v.name}`);
    await db
      .from("products")
      .update({ is_available: false })
      .in("name", variantNames);
  }
}

// ── PUT /:id — Update stock item ────────────────────────────────────

async function updateStockItem(
  req: Request,
  itemId: string,
  user: AuthUser,
): Promise<Response> {
  if (!["manager", "admin", "super_admin", "org_admin"].includes(user.role)) {
    return error("Insufficient permissions. Manager role or above required.", 403);
  }

  const { valid, errors, data: body } = await validateBody(req, {});
  if (!valid) return error(errors.join(", "), 400);

  const db = getSupabase();

  // Verify item belongs to user's outlet
  const { data: itemCheck } = await db
    .from("stock_items")
    .select("id")
    .eq("id", itemId)
    .eq("outlet_id", user.outletId)
    .maybeSingle();

  if (!itemCheck) {
    return error("Stock item not found in your outlet.", 404);
  }

  // Build update payload from known fields
  const updates: Record<string, any> = {};
  const fieldMap: Record<string, string> = {
    name: "name",
    category: "category",
    sellPrice: "sell_price",
    costPrice: "cost_price",
    currentStock: "current_stock",
    pricePerPiece: "price_per_piece",
    piecesPerPack: "pieces_per_pack",
    minStock: "min_stock",
    nightSurchargePct: "night_surcharge_rs",
    sku: "sku",
    unit: "unit",
    type: "type",
  };

  for (const [camelKey, snakeKey] of Object.entries(fieldMap)) {
    if (body[camelKey] !== undefined) {
      updates[snakeKey] = body[camelKey];
    }
  }

  if (Object.keys(updates).length === 0 && !body.variants) {
    return error("No fields to update.", 400);
  }

  if (Object.keys(updates).length > 0) {
    const { error: updateErr } = await db
      .from("stock_items")
      .update(updates)
      .eq("id", itemId);

    if (updateErr) return error(updateErr.message, 500);
  }

  // Handle variants if provided
  const variants = body.variants as any[] | undefined;
  if (variants && Array.isArray(variants)) {
    // Delete existing and re-create
    await db.from("stock_variants").delete().eq("stock_item_id", itemId);

    if (variants.length > 0) {
      const variantsData = variants.map((v: any) => ({
        stock_item_id: itemId,
        name: v.name,
        pieces_per_pack: v.piecesPerPack || 1,
        sell_price: v.sellPrice || 0,
        current_stock: v.currentStock || 0,
      }));
      await db.from("stock_variants").insert(variantsData);
    }
  }

  // Auto-sync if cigarette category
  const category = (body.category as string) || "";
  const cigaretteCategories = [
    "Cigarettes", "Cigerretes", "Cigarretes", "Cigarette",
    "cigarettes", "cigerretes", "cigarretes", "cigarette",
  ];

  if (cigaretteCategories.includes(category)) {
    try {
      const { data: linkedProducts } = await db
        .from("recipes")
        .select("product_id, quantity")
        .eq("ingredient_id", itemId);

      if (linkedProducts && linkedProducts.length > 0) {
        for (const lp of linkedProducts) {
          let newPrice = body.sellPrice as number;
          let newProdName = body.name as string;

          if (lp.quantity < 1) {
            newPrice =
              (body.pricePerPiece as number) ||
              (body.sellPrice as number) / ((body.piecesPerPack as number) || 20);
            newProdName = `${body.name} (Loose)`;
          }

          await db
            .from("products")
            .update({ name: newProdName, price: newPrice })
            .eq("id", lp.product_id);
        }
      }
    } catch (err) {
      console.error("Failed to sync stock update to menu:", err);
    }
  }

  return success({ updated: true });
}

// ── DELETE /:id — Soft delete stock item ────────────────────────────

async function deleteStockItem(
  itemId: string,
  user: AuthUser,
): Promise<Response> {
  if (!["manager", "admin", "super_admin", "org_admin"].includes(user.role)) {
    return error("Insufficient permissions. Manager role or above required.", 403);
  }

  const db = getSupabase();

  // Get item details for cleanup (scoped to user's outlet)
  const { data: item } = await db
    .from("stock_items")
    .select("name")
    .eq("id", itemId)
    .eq("outlet_id", user.outletId)
    .single();

  if (!item) return error("Stock item not found.", 404);

  // Find linked products via recipes
  const { data: linkedProducts } = await db
    .from("recipes")
    .select("product_id")
    .eq("ingredient_id", itemId);

  const productIds = new Set<string>();
  if (linkedProducts) {
    linkedProducts.forEach((p: any) => productIds.add(p.product_id));
  }

  // Name-based cleanup for cigarettes
  if (item.name) {
    const { data: namedProducts } = await db
      .from("products")
      .select("id")
      .eq("outlet_id", user.outletId)
      .ilike("name", `%${item.name}%`);

    if (namedProducts) {
      namedProducts.forEach((p: any) => productIds.add(p.id));
    }
  }

  if (productIds.size > 0) {
    const idsArray = Array.from(productIds);
    await db
      .from("products")
      .update({ is_available: false })
      .in("id", idsArray);
    await db.from("recipes").delete().in("product_id", idsArray);
  }

  // Delete inventory transactions
  await db.from("inventory_transactions").delete().eq("stock_item_id", itemId);

  // Delete variants
  await db.from("stock_variants").delete().eq("stock_item_id", itemId);

  // Soft delete: mark as inactive
  const { error: deleteErr } = await db
    .from("stock_items")
    .update({ is_active: false })
    .eq("id", itemId);

  if (deleteErr) return error(deleteErr.message, 500);

  return success({ deleted: true });
}

// ── POST /:id/restock — Restock with transaction logging ────────────

async function restockItem(
  req: Request,
  itemId: string,
  user: AuthUser,
): Promise<Response> {
  const { valid, errors, data: body } = await validateBody(req, {
    quantity: { required: true, type: "number", min: 1 },
  });

  if (!valid) return error(errors.join(", "), 400);

  const db = getSupabase();

  // Verify item belongs to user's outlet
  const { data: itemCheck } = await db
    .from("stock_items")
    .select("id")
    .eq("id", itemId)
    .eq("outlet_id", user.outletId)
    .maybeSingle();

  if (!itemCheck) {
    return error("Stock item not found in your outlet.", 404);
  }

  // Log the transaction
  const { error: txError } = await db.from("inventory_transactions").insert({
    stock_item_id: itemId,
    variant_id: (body.variantId as string) || null,
    type: "purchase",
    quantity: body.quantity,
    notes: (body.notes as string) || null,
    staff_id: user.staffId,
  });

  if (txError) return error(txError.message, 500);

  // Update the stock count
  if (body.variantId) {
    const { error: rpcErr } = await db.rpc("increment_variant_stock", {
      p_variant_id: body.variantId,
      p_qty: body.quantity,
    });

    if (rpcErr) {
      // Manual fallback
      const { data: v } = await db
        .from("stock_variants")
        .select("current_stock")
        .eq("id", body.variantId)
        .single();
      if (v) {
        await db
          .from("stock_variants")
          .update({ current_stock: (v.current_stock || 0) + (body.quantity as number) })
          .eq("id", body.variantId);
      }
    }
  } else {
    const { error: rpcErr } = await db.rpc("increment_stock", {
      p_item_id: itemId,
      p_qty: body.quantity,
    });

    if (rpcErr) {
      // Manual fallback
      const { data: i } = await db
        .from("stock_items")
        .select("current_stock")
        .eq("id", itemId)
        .single();
      if (i) {
        await db
          .from("stock_items")
          .update({ current_stock: (i.current_stock || 0) + (body.quantity as number) })
          .eq("id", itemId);
      }
    }
  }

  return success({ restocked: true, quantity: body.quantity });
}

// ── POST /:id/wastage — Log wastage with reason and staff ───────────

async function logWastage(
  req: Request,
  itemId: string,
  user: AuthUser,
): Promise<Response> {
  const { valid, errors, data: body } = await validateBody(req, {
    quantity: { required: true, type: "number", min: 1 },
    reason: { required: true, type: "string", minLength: 1 },
  });

  if (!valid) return error(errors.join(", "), 400);

  const db = getSupabase();
  const qty = body.quantity as number;

  // Verify item belongs to user's outlet
  const { data: itemCheck } = await db
    .from("stock_items")
    .select("id")
    .eq("id", itemId)
    .eq("outlet_id", user.outletId)
    .maybeSingle();

  if (!itemCheck) {
    return error("Stock item not found in your outlet.", 404);
  }

  // Log the wastage transaction
  const { error: txError } = await db.from("inventory_transactions").insert({
    stock_item_id: itemId,
    type: "wastage",
    quantity: -qty,
    notes: body.reason,
    staff_id: user.staffId,
  });

  if (txError) return error(txError.message, 500);

  // Decrement stock
  const { error: rpcErr } = await db.rpc("increment_stock", {
    p_item_id: itemId,
    p_qty: -qty,
  });

  if (rpcErr) {
    // Manual fallback
    const { data: i } = await db
      .from("stock_items")
      .select("current_stock")
      .eq("id", itemId)
      .single();
    if (i) {
      await db
        .from("stock_items")
        .update({ current_stock: Math.max(0, (i.current_stock || 0) - qty) })
        .eq("id", itemId);
    }
  }

  return success({ logged: true, quantity: qty, reason: body.reason });
}

// ── GET /:id/history — Stock movement history ───────────────────────

async function getItemHistory(
  req: Request,
  itemId: string,
  user: AuthUser,
): Promise<Response> {
  const { limit, offset } = parsePagination(req);
  const url = new URL(req.url);
  const actionType = url.searchParams.get("action_type");
  const dateFrom = url.searchParams.get("date_from");
  const dateTo = url.searchParams.get("date_to");

  const db = getSupabase();

  // Verify item belongs to user's outlet
  const { data: itemCheck } = await db
    .from("stock_items")
    .select("id")
    .eq("id", itemId)
    .eq("outlet_id", user.outletId)
    .maybeSingle();

  if (!itemCheck) {
    return error("Stock item not found in your outlet.", 404);
  }

  // Try stock_history first (detailed), fall back to inventory_transactions
  let query = db
    .from("stock_history")
    .select(
      "*, stock_items!inner(name, category), stock_variants(name), staff(name)",
      { count: "exact" },
    )
    .eq("stock_item_id", itemId)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (actionType) query = query.eq("action_type", actionType);
  if (dateFrom) query = query.gte("created_at", dateFrom);
  if (dateTo) query = query.lte("created_at", dateTo);

  const { data, error: dbError, count } = await query;

  if (dbError) {
    // Fall back to inventory_transactions table
    let fallbackQuery = db
      .from("inventory_transactions")
      .select("*, stock_items(name, unit)", { count: "exact" })
      .eq("stock_item_id", itemId)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (actionType) fallbackQuery = fallbackQuery.eq("type", actionType);
    if (dateFrom) fallbackQuery = fallbackQuery.gte("created_at", dateFrom);
    if (dateTo) fallbackQuery = fallbackQuery.lte("created_at", dateTo);

    const { data: fbData, error: fbErr, count: fbCount } = await fallbackQuery;

    if (fbErr) return error(fbErr.message, 500);

    return success({
      history: (fbData || []).map((t: any) => ({
        id: t.id,
        stockItemId: t.stock_item_id,
        itemName: t.stock_items?.name || "Unknown",
        type: t.type,
        quantity: t.quantity,
        notes: t.notes,
        staffId: t.staff_id,
        createdAt: t.created_at,
      })),
      total: fbCount || 0,
      limit,
      offset,
    });
  }

  return success({
    history: (data || []).map((h: any) => ({
      id: h.id,
      stockItemId: h.stock_item_id,
      itemName: h.stock_items?.name || "Unknown",
      variantId: h.variant_id,
      variantName: h.stock_variants?.name || null,
      actionType: h.action_type,
      quantityBefore: h.quantity_before,
      quantityAfter: h.quantity_after,
      quantityChange: h.quantity_change,
      unitCost: h.unit_cost,
      unitPrice: h.unit_price,
      staffId: h.staff_id,
      staffName: h.staff?.name || null,
      orderId: h.order_id,
      notes: h.notes,
      createdAt: h.created_at,
    })),
    total: count || 0,
    limit,
    offset,
  });
}

// ── PUT /:id/adjust — Manual stock adjustment ──────────────────────

async function adjustStock(
  req: Request,
  itemId: string,
  user: AuthUser,
): Promise<Response> {
  if (!["manager", "admin", "super_admin", "org_admin"].includes(user.role)) {
    return error("Insufficient permissions. Manager role or above required.", 403);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    quantity: { required: true, type: "number" },
    reason: { required: true, type: "string", minLength: 1 },
  });

  if (!valid) return error(errors.join(", "), 400);

  const db = getSupabase();
  const qty = body.quantity as number;

  // Get current stock for logging (scoped to user's outlet)
  const { data: current } = await db
    .from("stock_items")
    .select("current_stock, name")
    .eq("id", itemId)
    .eq("outlet_id", user.outletId)
    .single();

  if (!current) return error("Stock item not found.", 404);

  const newStock = (current.current_stock || 0) + qty;
  if (newStock < 0) {
    return error("Adjustment would result in negative stock.", 400);
  }

  // Log the adjustment
  const { error: txError } = await db.from("inventory_transactions").insert({
    stock_item_id: itemId,
    type: "adjustment",
    quantity: qty,
    notes: `Manual adjustment: ${body.reason}`,
    staff_id: user.staffId,
  });

  if (txError) {
    console.error("Failed to log adjustment transaction:", txError);
  }

  // Update stock
  const { error: updateErr } = await db
    .from("stock_items")
    .update({ current_stock: newStock })
    .eq("id", itemId);

  if (updateErr) return error(updateErr.message, 500);

  return success({
    adjusted: true,
    previousStock: current.current_stock,
    newStock,
    change: qty,
    reason: body.reason,
  });
}

// ── Main Router ─────────────────────────────────────────────────────

const handler = withAuth(async (req: Request, user: AuthUser) => {
  const { id, action } = parseRoute(req);
  const method = req.method;

  try {
    // GET / — List stock items
    if (method === "GET" && !id) {
      return await listStockItems(req, user.outletId);
    }

    // POST / — Create stock item
    if (method === "POST" && !id) {
      return await createStockItem(req, user);
    }

    // Routes that require an ID
    if (!id) {
      return error(`Method ${method} requires a stock item ID.`, 400);
    }

    // POST /:id/restock
    if (method === "POST" && action === "restock") {
      return await restockItem(req, id, user);
    }

    // POST /:id/wastage
    if (method === "POST" && action === "wastage") {
      return await logWastage(req, id, user);
    }

    // GET /:id/history
    if (method === "GET" && action === "history") {
      return await getItemHistory(req, id, user);
    }

    // PUT /:id/adjust
    if (method === "PUT" && action === "adjust") {
      return await adjustStock(req, id, user);
    }

    // PUT /:id — Update stock item
    if (method === "PUT" && !action) {
      return await updateStockItem(req, id, user);
    }

    // DELETE /:id — Soft delete
    if (method === "DELETE" && !action) {
      return await deleteStockItem(id, user);
    }

    return error(`Route not found: ${method} /inventory/${id}${action ? "/" + action : ""}`, 404);
  } catch (e) {
    console.error("[inventory] Unhandled error:", e);
    return error("Internal server error.", 500);
  }
});

serve(async (req: Request) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  return handler(req);
});
