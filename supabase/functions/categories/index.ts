// supabase/functions/categories/index.ts
// Categories CRUD Edge Function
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
  const parts = url.pathname.split("/").filter(Boolean);
  // parts[0] = "categories", parts[1] = id (optional)
  if (parts.length >= 2) {
    return { id: parts[1] };
  }
  return {};
}

/** GET / — List categories for outlet, sorted by sort_order */
async function listCategories(outletId: string): Promise<Response> {
  const db = getSupabase();

  const { data, error: dbError } = await db
    .from("categories")
    .select("*")
    .eq("outlet_id", outletId)
    .order("sort_order", { ascending: true });

  if (dbError) {
    return error(dbError.message, 500);
  }

  const categories = (data || []).map((c: any) => ({
    id: c.id,
    name: c.name,
    icon: c.icon,
    sortOrder: c.sort_order,
    isActive: c.is_active,
  }));

  return success(categories);
}

/** POST / — Create category (manager+ role required) */
async function createCategory(
  req: Request,
  outletId: string,
  role: string,
): Promise<Response> {
  if (!["manager", "admin", "super_admin", "org_admin"].includes(role)) {
    return error("Insufficient permissions. Manager role or above required.", 403);
  }

  const body = await validateBody(req, {
    required: ["name"],
    optional: ["icon", "sort_order", "is_active"],
  });

  if (body instanceof Response) return body;

  if (!body.name || typeof body.name !== "string" || body.name.trim() === "") {
    return error("Category name is required.", 400);
  }

  const db = getSupabase();

  // Check for duplicate name within outlet
  const { data: existing } = await db
    .from("categories")
    .select("id")
    .eq("outlet_id", outletId)
    .ilike("name", body.name.trim())
    .maybeSingle();

  if (existing) {
    return error(`Category with name "${body.name}" already exists.`, 409);
  }

  const { data: newCat, error: insertErr } = await db
    .from("categories")
    .insert({
      name: body.name.trim(),
      icon: body.icon || null,
      sort_order: body.sort_order ?? 99,
      is_active: body.is_active ?? true,
      outlet_id: outletId,
    })
    .select()
    .single();

  if (insertErr) {
    return error(insertErr.message, 500);
  }

  return success(
    {
      id: newCat.id,
      name: newCat.name,
      icon: newCat.icon,
      sortOrder: newCat.sort_order,
      isActive: newCat.is_active,
    },
    201,
  );
}

/** PUT /:id — Update category (manager+ role required) */
async function updateCategory(
  req: Request,
  categoryId: string,
  outletId: string,
  role: string,
): Promise<Response> {
  if (!["manager", "admin", "super_admin", "org_admin"].includes(role)) {
    return error("Insufficient permissions. Manager role or above required.", 403);
  }

  const body = await validateBody(req, {
    optional: ["name", "icon", "sort_order", "is_active"],
  });

  if (body instanceof Response) return body;

  const updates: Record<string, any> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.icon !== undefined) updates.icon = body.icon;
  if (body.sort_order !== undefined) updates.sort_order = body.sort_order;
  if (body.is_active !== undefined) updates.is_active = body.is_active;

  if (Object.keys(updates).length === 0) {
    return error("No fields to update.", 400);
  }

  const db = getSupabase();

  const { data: updated, error: updateErr } = await db
    .from("categories")
    .update(updates)
    .eq("id", categoryId)
    .eq("outlet_id", outletId)
    .select()
    .single();

  if (updateErr) {
    if (updateErr.code === "PGRST116") {
      return error("Category not found.", 404);
    }
    return error(updateErr.message, 500);
  }

  return success({
    id: updated.id,
    name: updated.name,
    icon: updated.icon,
    sortOrder: updated.sort_order,
    isActive: updated.is_active,
  });
}

/** DELETE /:id — Soft delete category (manager+ role required) */
async function deleteCategory(
  categoryId: string,
  outletId: string,
  role: string,
): Promise<Response> {
  if (!["manager", "admin", "super_admin", "org_admin"].includes(role)) {
    return error("Insufficient permissions. Manager role or above required.", 403);
  }

  const db = getSupabase();

  // First verify the category exists and belongs to this outlet
  const { data: cat } = await db
    .from("categories")
    .select("id")
    .eq("id", categoryId)
    .eq("outlet_id", outletId)
    .maybeSingle();

  if (!cat) {
    return error("Category not found.", 404);
  }

  // Unlink products from this category (set category_id to null)
  await db
    .from("products")
    .update({ category_id: null })
    .eq("category_id", categoryId)
    .eq("outlet_id", outletId);

  // Soft delete: mark as inactive rather than hard delete
  // If the schema supports is_archived, use that; otherwise deactivate
  const { error: deleteErr } = await db
    .from("categories")
    .update({ is_active: false })
    .eq("id", categoryId)
    .eq("outlet_id", outletId);

  if (deleteErr) {
    return error(deleteErr.message, 500);
  }

  return success({ deleted: true });
}

serve(
  withAuth(async (req: Request): Promise<Response> => {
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
          return await listCategories(outletId);

        case "POST":
          if (id) return error("POST does not accept an ID in the URL.", 400);
          return await createCategory(req, outletId, role);

        case "PUT":
          if (!id) return error("PUT requires a category ID in the URL.", 400);
          return await updateCategory(req, id, outletId, role);

        case "DELETE":
          if (!id) return error("DELETE requires a category ID in the URL.", 400);
          return await deleteCategory(id, outletId, role);

        default:
          return error(`Method ${req.method} not allowed.`, 405);
      }
    } catch (e) {
      console.error("[categories] Unhandled error:", e);
      return error("Internal server error.", 500);
    }
  }),
);
