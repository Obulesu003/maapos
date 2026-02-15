// supabase/functions/modifiers/index.ts
// Modifiers CRUD Edge Function
// Handles: GET /, POST /groups, POST /options, POST /link, GET /product/:id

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

/** GET / — List all modifier groups with options for outlet */
async function listModifierGroups(outletId: string): Promise<Response> {
  const db = getSupabase();

  const { data, error: dbError } = await db
    .from("modifier_groups")
    .select("*, modifier_options(*)")
    .eq("outlet_id", outletId)
    .order("name", { ascending: true });

  if (dbError) {
    return error(dbError.message, 500);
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
    })),
  }));

  return success(groups);
}

/** POST /groups — Create modifier group */
async function createModifierGroup(
  req: Request,
  outletId: string,
  role: string,
): Promise<Response> {
  if (!["manager", "admin", "super_admin", "org_admin"].includes(role)) {
    return error("Insufficient permissions. Manager role or above required.", 403);
  }

  const body = await validateBody(req, {
    required: ["name"],
    optional: ["min_select", "max_select"],
  });

  if (body instanceof Response) return body;

  if (!body.name || typeof body.name !== "string" || body.name.trim() === "") {
    return error("Modifier group name is required.", 400);
  }

  const db = getSupabase();

  const { data: group, error: insertErr } = await db
    .from("modifier_groups")
    .insert({
      name: body.name.trim(),
      min_select: body.min_select ?? 0,
      max_select: body.max_select ?? 1,
      outlet_id: outletId,
    })
    .select()
    .single();

  if (insertErr) {
    return error(insertErr.message, 500);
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
  );
}

/** POST /options — Add option to a modifier group */
async function addModifierOption(
  req: Request,
  outletId: string,
  role: string,
): Promise<Response> {
  if (!["manager", "admin", "super_admin", "org_admin"].includes(role)) {
    return error("Insufficient permissions. Manager role or above required.", 403);
  }

  const body = await validateBody(req, {
    required: ["group_id", "name", "price"],
  });

  if (body instanceof Response) return body;

  if (!body.name || typeof body.name !== "string" || body.name.trim() === "") {
    return error("Option name is required.", 400);
  }

  if (typeof body.price !== "number" || body.price < 0) {
    return error("Price must be a non-negative number.", 400);
  }

  const db = getSupabase();

  // Verify the group belongs to this outlet
  const { data: grp } = await db
    .from("modifier_groups")
    .select("id")
    .eq("id", body.group_id)
    .eq("outlet_id", outletId)
    .maybeSingle();

  if (!grp) {
    return error("Modifier group not found or does not belong to this outlet.", 404);
  }

  const { data: opt, error: insertErr } = await db
    .from("modifier_options")
    .insert({
      group_id: body.group_id,
      name: body.name.trim(),
      price: body.price,
    })
    .select()
    .single();

  if (insertErr) {
    return error(insertErr.message, 500);
  }

  return success(
    {
      id: opt.id,
      groupId: opt.group_id,
      name: opt.name,
      price: parseFloat(opt.price),
    },
    201,
  );
}

/** POST /link — Link a modifier group to a product */
async function linkModifierToProduct(
  req: Request,
  outletId: string,
  role: string,
): Promise<Response> {
  if (!["manager", "admin", "super_admin", "org_admin"].includes(role)) {
    return error("Insufficient permissions. Manager role or above required.", 403);
  }

  const body = await validateBody(req, {
    required: ["product_id", "group_id"],
  });

  if (body instanceof Response) return body;

  const db = getSupabase();

  // Verify product belongs to outlet
  const { data: prod } = await db
    .from("products")
    .select("id")
    .eq("id", body.product_id)
    .eq("outlet_id", outletId)
    .maybeSingle();

  if (!prod) {
    return error("Product not found or does not belong to this outlet.", 404);
  }

  // Verify group belongs to outlet
  const { data: grp } = await db
    .from("modifier_groups")
    .select("id")
    .eq("id", body.group_id)
    .eq("outlet_id", outletId)
    .maybeSingle();

  if (!grp) {
    return error("Modifier group not found or does not belong to this outlet.", 404);
  }

  // Check if link already exists
  const { data: existingLink } = await db
    .from("product_modifiers")
    .select("product_id")
    .eq("product_id", body.product_id)
    .eq("group_id", body.group_id)
    .maybeSingle();

  if (existingLink) {
    return error("This modifier group is already linked to this product.", 409);
  }

  const { error: insertErr } = await db
    .from("product_modifiers")
    .insert({
      product_id: body.product_id,
      group_id: body.group_id,
    });

  if (insertErr) {
    return error(insertErr.message, 500);
  }

  return success({ linked: true }, 201);
}

/** GET /product/:id — Get modifiers for a specific product */
async function getProductModifiers(
  productId: string,
  outletId: string,
): Promise<Response> {
  const db = getSupabase();

  // Verify product belongs to outlet
  const { data: prod } = await db
    .from("products")
    .select("id")
    .eq("id", productId)
    .eq("outlet_id", outletId)
    .maybeSingle();

  if (!prod) {
    return error("Product not found or does not belong to this outlet.", 404);
  }

  const { data, error: dbError } = await db
    .from("product_modifiers")
    .select(`
      group_id,
      modifier_groups (
        id, name, min_select, max_select,
        modifier_options ( id, group_id, name, price )
      )
    `)
    .eq("product_id", productId);

  if (dbError) {
    return error(dbError.message, 500);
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
      })),
    };
  });

  return success(modifiers);
}

serve(
  withAuth(async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") {
      return handleCors(req);
    }

    const url = new URL(req.url);
    const { action, id } = parseRoute(url);
    const user = getUser(req);
    const { outletId, role } = user;

    try {
      // GET / — list all modifier groups
      if (req.method === "GET" && !action) {
        return await listModifierGroups(outletId);
      }

      // GET /product/:id — get modifiers for a product
      if (req.method === "GET" && action === "product" && id) {
        return await getProductModifiers(id, outletId);
      }

      // POST /groups — create modifier group
      if (req.method === "POST" && action === "groups") {
        return await createModifierGroup(req, outletId, role);
      }

      // POST /options — add option to group
      if (req.method === "POST" && action === "options") {
        return await addModifierOption(req, outletId, role);
      }

      // POST /link — link group to product
      if (req.method === "POST" && action === "link") {
        return await linkModifierToProduct(req, outletId, role);
      }

      return error(`${req.method} ${url.pathname} not found.`, 404);
    } catch (e) {
      console.error("[modifiers] Unhandled error:", e);
      return error("Internal server error.", 500);
    }
  }),
);
