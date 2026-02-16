// supabase/functions/modifiers/index.ts
// Modifiers CRUD Edge Function
// Handles: GET /, POST /groups, POST /options, POST /link, GET /product/:id
//          POST /update-group, POST /update-option, POST /delete-group,
//          POST /delete-option, POST /unlink, POST /toggle-option, POST /bulk-link

import { serve } from "https://deno.land/std@0.208.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";
import { withAuth, type AuthUser } from "../_shared/auth.ts";
import { validateBody } from "../_shared/validate.ts";
import { success, error } from "../_shared/response.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function getSupabase() {
  return createClient(supabaseUrl, supabaseServiceKey);
}

function flattenErrors(errors: Record<string, string[]>): string {
  return Object.values(errors).flat().join("; ");
}

const MANAGER_ROLES = ["owner", "manager", "admin", "super_admin", "org_admin"];

/** Parse route segments after /modifiers/ */
function parseRoute(url: URL): { action?: string; id?: string } {
  const parts = url.pathname.split("/").filter(Boolean);
  // parts[0] = "modifiers"
  // /modifiers => {}
  // /modifiers/groups => { action: "groups" }
  // /modifiers/options => { action: "options" }
  // /modifiers/link => { action: "link" }
  // /modifiers/product/:id => { action: "product", id: ":id" }
  if (parts.length >= 3 && parts[1] === "product") {
    return { action: "product", id: parts[2] };
  }
  if (parts.length >= 2) {
    return { action: parts[1] };
  }
  return {};
}

// ── GET / — List all modifier groups with options for outlet ─────────
async function listModifierGroups(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const origin = req.headers.get("Origin");
  const db = getSupabase();

  const { data, error: dbError } = await db
    .from("modifier_groups")
    .select("*, modifier_options(*)")
    .eq("outlet_id", user.outletId)
    .order("name", { ascending: true });

  if (dbError) {
    return error(dbError.message, 500, undefined, origin);
  }

  const groups = (data || []).map((g: any) => ({
    id: g.id,
    name: g.name,
    minSelect: g.min_select,
    maxSelect: g.max_select,
    options: (g.modifier_options || []).map((o: any) => ({
      id: o.id,
      groupId: o.group_id,
      name: o.name,
      price: parseFloat(o.price),
      sortOrder: o.sort_order ?? 0,
      isAvailable: o.is_available ?? true,
    })),
  }));

  return success(groups, 200, origin);
}

// ── POST /groups — Create modifier group ─────────────────────────────
async function createModifierGroup(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (!MANAGER_ROLES.includes(user.role)) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    name: { type: "string", required: true, minLength: 1, maxLength: 200 },
    min_select: { type: "number", min: 0 },
    max_select: { type: "number", min: 0 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  const { data: group, error: insertErr } = await db
    .from("modifier_groups")
    .insert({
      name: (body.name as string).trim(),
      min_select: body.min_select ?? 0,
      max_select: body.max_select ?? 1,
      outlet_id: user.outletId,
    })
    .select()
    .single();

  if (insertErr) {
    return error(insertErr.message, 500, undefined, origin);
  }

  return success(
    {
      id: group.id,
      name: group.name,
      minSelect: group.min_select,
      maxSelect: group.max_select,
      options: [],
    },
    201,
    origin,
  );
}

// ── POST /options — Add option to a modifier group ───────────────────
async function addModifierOption(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (!MANAGER_ROLES.includes(user.role)) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    group_id: { type: "uuid", required: true },
    name: { type: "string", required: true, minLength: 1, maxLength: 200 },
    price: { type: "number", required: true, min: 0 },
    sort_order: { type: "number", min: 0 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  // Verify the group belongs to this outlet
  const { data: grp } = await db
    .from("modifier_groups")
    .select("id")
    .eq("id", body.group_id)
    .eq("outlet_id", user.outletId)
    .maybeSingle();

  if (!grp) {
    return error("Modifier group not found or does not belong to this outlet.", 404, undefined, origin);
  }

  const { data: opt, error: insertErr } = await db
    .from("modifier_options")
    .insert({
      group_id: body.group_id,
      name: (body.name as string).trim(),
      price: body.price,
      sort_order: body.sort_order ?? 0,
    })
    .select()
    .single();

  if (insertErr) {
    return error(insertErr.message, 500, undefined, origin);
  }

  return success(
    {
      id: opt.id,
      groupId: opt.group_id,
      name: opt.name,
      price: parseFloat(opt.price),
      sortOrder: opt.sort_order ?? 0,
      isAvailable: opt.is_available ?? true,
    },
    201,
    origin,
  );
}

// ── POST /link — Link a modifier group to a product ──────────────────
async function linkModifierToProduct(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (!MANAGER_ROLES.includes(user.role)) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    product_id: { type: "uuid", required: true },
    group_id: { type: "uuid", required: true },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  // Verify product belongs to outlet
  const { data: prod } = await db
    .from("products")
    .select("id")
    .eq("id", body.product_id)
    .eq("outlet_id", user.outletId)
    .maybeSingle();

  if (!prod) {
    return error("Product not found or does not belong to this outlet.", 404, undefined, origin);
  }

  // Verify group belongs to outlet
  const { data: grp } = await db
    .from("modifier_groups")
    .select("id")
    .eq("id", body.group_id)
    .eq("outlet_id", user.outletId)
    .maybeSingle();

  if (!grp) {
    return error("Modifier group not found or does not belong to this outlet.", 404, undefined, origin);
  }

  // Check if link already exists
  const { data: existingLink } = await db
    .from("product_modifiers")
    .select("product_id")
    .eq("product_id", body.product_id)
    .eq("group_id", body.group_id)
    .maybeSingle();

  if (existingLink) {
    return error("This modifier group is already linked to this product.", 409, undefined, origin);
  }

  const { error: insertErr } = await db
    .from("product_modifiers")
    .insert({
      product_id: body.product_id,
      group_id: body.group_id,
    });

  if (insertErr) {
    return error(insertErr.message, 500, undefined, origin);
  }

  return success({ linked: true }, 201, origin);
}

// ── GET /product/:id — Get modifiers for a specific product ──────────
async function getProductModifiers(
  req: Request,
  productId: string,
  user: AuthUser,
): Promise<Response> {
  const origin = req.headers.get("Origin");
  const db = getSupabase();

  // Verify product belongs to outlet
  const { data: prod } = await db
    .from("products")
    .select("id")
    .eq("id", productId)
    .eq("outlet_id", user.outletId)
    .maybeSingle();

  if (!prod) {
    return error("Product not found or does not belong to this outlet.", 404, undefined, origin);
  }

  const { data, error: dbError } = await db
    .from("product_modifiers")
    .select(`
      group_id,
      modifier_groups (
        id, name, min_select, max_select,
        modifier_options ( id, group_id, name, price, sort_order, is_available )
      )
    `)
    .eq("product_id", productId);

  if (dbError) {
    return error(dbError.message, 500, undefined, origin);
  }

  const modifiers = (data || []).map((pm: any) => {
    const g = pm.modifier_groups;
    return {
      id: g.id,
      name: g.name,
      minSelect: g.min_select,
      maxSelect: g.max_select,
      options: (g.modifier_options || []).map((o: any) => ({
        id: o.id,
        groupId: o.group_id,
        name: o.name,
        price: parseFloat(o.price),
        sortOrder: o.sort_order ?? 0,
        isAvailable: o.is_available ?? true,
      })),
    };
  });

  return success(modifiers, 200, origin);
}

// ── POST /update-group — Update modifier group ──────────────────────
async function updateModifierGroup(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (!MANAGER_ROLES.includes(user.role)) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    group_id: { type: "uuid", required: true },
    name: { type: "string", minLength: 1, maxLength: 200 },
    min_select: { type: "number", min: 0 },
    max_select: { type: "number", min: 0 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  // Verify the group belongs to this outlet
  const { data: grp } = await db
    .from("modifier_groups")
    .select("id")
    .eq("id", body.group_id)
    .eq("outlet_id", user.outletId)
    .maybeSingle();

  if (!grp) {
    return error("Modifier group not found or does not belong to this outlet.", 404, undefined, origin);
  }

  // Build update payload with only provided fields
  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = (body.name as string).trim();
  if (body.min_select !== undefined) updates.min_select = body.min_select;
  if (body.max_select !== undefined) updates.max_select = body.max_select;

  if (Object.keys(updates).length === 0) {
    return error("No fields to update. Provide name, min_select, or max_select.", 400, undefined, origin);
  }

  const { data: updated, error: updateErr } = await db
    .from("modifier_groups")
    .update(updates)
    .eq("id", body.group_id)
    .select()
    .single();

  if (updateErr) {
    return error(updateErr.message, 500, undefined, origin);
  }

  return success(
    {
      id: updated.id,
      name: updated.name,
      minSelect: updated.min_select,
      maxSelect: updated.max_select,
    },
    200,
    origin,
  );
}

// ── POST /update-option — Update modifier option ────────────────────
async function updateModifierOption(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (!MANAGER_ROLES.includes(user.role)) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    option_id: { type: "uuid", required: true },
    name: { type: "string", minLength: 1, maxLength: 200 },
    price: { type: "number", min: 0 },
    sort_order: { type: "number", min: 0 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  // Verify the option belongs to a group in this outlet
  const { data: opt } = await db
    .from("modifier_options")
    .select("id, group_id, modifier_groups!inner(outlet_id)")
    .eq("id", body.option_id)
    .eq("modifier_groups.outlet_id", user.outletId)
    .maybeSingle();

  if (!opt) {
    return error("Modifier option not found or does not belong to this outlet.", 404, undefined, origin);
  }

  // Build update payload with only provided fields
  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = (body.name as string).trim();
  if (body.price !== undefined) updates.price = body.price;
  if (body.sort_order !== undefined) updates.sort_order = body.sort_order;

  if (Object.keys(updates).length === 0) {
    return error("No fields to update. Provide name, price, or sort_order.", 400, undefined, origin);
  }

  const { data: updated, error: updateErr } = await db
    .from("modifier_options")
    .update(updates)
    .eq("id", body.option_id)
    .select()
    .single();

  if (updateErr) {
    return error(updateErr.message, 500, undefined, origin);
  }

  return success(
    {
      id: updated.id,
      groupId: updated.group_id,
      name: updated.name,
      price: parseFloat(updated.price),
      sortOrder: updated.sort_order ?? 0,
      isAvailable: updated.is_available ?? true,
    },
    200,
    origin,
  );
}

// ── POST /delete-group — Delete modifier group + cascade ────────────
async function deleteModifierGroup(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (!MANAGER_ROLES.includes(user.role)) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    group_id: { type: "uuid", required: true },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  // Verify the group belongs to this outlet
  const { data: grp } = await db
    .from("modifier_groups")
    .select("id")
    .eq("id", body.group_id)
    .eq("outlet_id", user.outletId)
    .maybeSingle();

  if (!grp) {
    return error("Modifier group not found or does not belong to this outlet.", 404, undefined, origin);
  }

  // Cascade: delete product_modifiers links
  const { error: unlinkErr } = await db
    .from("product_modifiers")
    .delete()
    .eq("group_id", body.group_id);

  if (unlinkErr) {
    return error(unlinkErr.message, 500, undefined, origin);
  }

  // Cascade: delete modifier_options
  const { error: optErr } = await db
    .from("modifier_options")
    .delete()
    .eq("group_id", body.group_id);

  if (optErr) {
    return error(optErr.message, 500, undefined, origin);
  }

  // Delete the group itself
  const { error: grpErr } = await db
    .from("modifier_groups")
    .delete()
    .eq("id", body.group_id);

  if (grpErr) {
    return error(grpErr.message, 500, undefined, origin);
  }

  return success({ deleted: true, groupId: body.group_id }, 200, origin);
}

// ── POST /delete-option — Delete a modifier option ──────────────────
async function deleteModifierOption(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (!MANAGER_ROLES.includes(user.role)) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    option_id: { type: "uuid", required: true },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  // Verify the option belongs to a group in this outlet
  const { data: opt } = await db
    .from("modifier_options")
    .select("id, modifier_groups!inner(outlet_id)")
    .eq("id", body.option_id)
    .eq("modifier_groups.outlet_id", user.outletId)
    .maybeSingle();

  if (!opt) {
    return error("Modifier option not found or does not belong to this outlet.", 404, undefined, origin);
  }

  const { error: delErr } = await db
    .from("modifier_options")
    .delete()
    .eq("id", body.option_id);

  if (delErr) {
    return error(delErr.message, 500, undefined, origin);
  }

  return success({ deleted: true, optionId: body.option_id }, 200, origin);
}

// ── POST /unlink — Remove a product-modifier group link ─────────────
async function unlinkModifierFromProduct(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (!MANAGER_ROLES.includes(user.role)) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    product_id: { type: "uuid", required: true },
    group_id: { type: "uuid", required: true },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  // Verify product belongs to outlet
  const { data: prod } = await db
    .from("products")
    .select("id")
    .eq("id", body.product_id)
    .eq("outlet_id", user.outletId)
    .maybeSingle();

  if (!prod) {
    return error("Product not found or does not belong to this outlet.", 404, undefined, origin);
  }

  // Check link exists
  const { data: existing } = await db
    .from("product_modifiers")
    .select("product_id")
    .eq("product_id", body.product_id)
    .eq("group_id", body.group_id)
    .maybeSingle();

  if (!existing) {
    return error("This modifier group is not linked to this product.", 404, undefined, origin);
  }

  const { error: delErr } = await db
    .from("product_modifiers")
    .delete()
    .eq("product_id", body.product_id)
    .eq("group_id", body.group_id);

  if (delErr) {
    return error(delErr.message, 500, undefined, origin);
  }

  return success({ unlinked: true }, 200, origin);
}

// ── POST /toggle-option — Toggle is_available on modifier option ────
async function toggleModifierOption(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (!MANAGER_ROLES.includes(user.role)) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    option_id: { type: "uuid", required: true },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();

  // Fetch current option and verify outlet ownership
  const { data: opt } = await db
    .from("modifier_options")
    .select("id, is_available, modifier_groups!inner(outlet_id)")
    .eq("id", body.option_id)
    .eq("modifier_groups.outlet_id", user.outletId)
    .maybeSingle();

  if (!opt) {
    return error("Modifier option not found or does not belong to this outlet.", 404, undefined, origin);
  }

  const newAvailable = !(opt.is_available ?? true);

  const { data: updated, error: updateErr } = await db
    .from("modifier_options")
    .update({ is_available: newAvailable })
    .eq("id", body.option_id)
    .select()
    .single();

  if (updateErr) {
    return error(updateErr.message, 500, undefined, origin);
  }

  return success(
    {
      id: updated.id,
      groupId: updated.group_id,
      name: updated.name,
      price: parseFloat(updated.price),
      sortOrder: updated.sort_order ?? 0,
      isAvailable: updated.is_available,
    },
    200,
    origin,
  );
}

// ── POST /bulk-link — Link a group to multiple products at once ─────
async function bulkLinkModifier(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (!MANAGER_ROLES.includes(user.role)) {
    return error("Manager+ role required", 403, undefined, origin);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    group_id: { type: "uuid", required: true },
    product_ids: { type: "array", required: true, minItems: 1 },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();
  const productIds = body.product_ids as string[];

  // Verify group belongs to outlet
  const { data: grp } = await db
    .from("modifier_groups")
    .select("id")
    .eq("id", body.group_id)
    .eq("outlet_id", user.outletId)
    .maybeSingle();

  if (!grp) {
    return error("Modifier group not found or does not belong to this outlet.", 404, undefined, origin);
  }

  // Verify all products belong to outlet
  const { data: products } = await db
    .from("products")
    .select("id")
    .in("id", productIds)
    .eq("outlet_id", user.outletId);

  const validProductIds = (products || []).map((p: any) => p.id);
  const invalidIds = productIds.filter((id) => !validProductIds.includes(id));

  if (invalidIds.length > 0) {
    return error(
      `Products not found or not in this outlet: ${invalidIds.join(", ")}`,
      404,
      undefined,
      origin,
    );
  }

  // Get existing links to avoid duplicates
  const { data: existingLinks } = await db
    .from("product_modifiers")
    .select("product_id")
    .eq("group_id", body.group_id)
    .in("product_id", productIds);

  const alreadyLinked = new Set((existingLinks || []).map((l: any) => l.product_id));
  const newLinks = productIds
    .filter((id) => !alreadyLinked.has(id))
    .map((product_id) => ({
      product_id,
      group_id: body.group_id as string,
    }));

  if (newLinks.length === 0) {
    return success(
      { linked: 0, skipped: productIds.length, message: "All products already linked." },
      200,
      origin,
    );
  }

  const { error: insertErr } = await db
    .from("product_modifiers")
    .insert(newLinks);

  if (insertErr) {
    return error(insertErr.message, 500, undefined, origin);
  }

  return success(
    {
      linked: newLinks.length,
      skipped: alreadyLinked.size,
    },
    201,
    origin,
  );
}

// ── Router ───────────────────────────────────────────────────────────
serve(
  withAuth(async ({ req, user }) => {
    const origin = req.headers.get("Origin");
    const url = new URL(req.url);
    const { action, id } = parseRoute(url);

    try {
      // GET / — list all modifier groups
      if (req.method === "GET" && !action) {
        return await listModifierGroups(req, user);
      }

      // GET /product/:id — get modifiers for a product
      if (req.method === "GET" && action === "product" && id) {
        return await getProductModifiers(req, id, user);
      }

      // POST routes
      if (req.method === "POST") {
        switch (action) {
          case "groups":
            return await createModifierGroup(req, user);
          case "options":
            return await addModifierOption(req, user);
          case "link":
            return await linkModifierToProduct(req, user);
          case "update-group":
            return await updateModifierGroup(req, user);
          case "update-option":
            return await updateModifierOption(req, user);
          case "delete-group":
            return await deleteModifierGroup(req, user);
          case "delete-option":
            return await deleteModifierOption(req, user);
          case "unlink":
            return await unlinkModifierFromProduct(req, user);
          case "toggle-option":
            return await toggleModifierOption(req, user);
          case "bulk-link":
            return await bulkLinkModifier(req, user);
          default:
            break;
        }
      }

      return error(`${req.method} ${url.pathname} not found.`, 404, undefined, origin);
    } catch (e) {
      console.error("[modifiers] Unhandled error:", e);
      return error("Internal server error.", 500, undefined, origin);
    }
  }),
);
