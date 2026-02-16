/**
 * Stock Categories Edge Function
 *
 * Routes:
 *   GET  /stock-categories  — List stock categories
 *   POST /stock-categories  — Create stock category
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

// ── GET / — List stock categories ───────────────────────────────────

async function listCategories(outletId: string): Promise<Response> {
  const db = getSupabase();

  // Try with outlet_id filter first, fall back without
  let { data, error: dbError } = await db
    .from("stock_categories")
    .select("*")
    .order("name", { ascending: true });

  if (dbError) return error(dbError.message, 500);

  const categories = (data || []).map((c: any) => ({
    id: c.id,
    name: c.name,
    type: c.type || "both",
    icon: c.icon || null,
    hasNightPricing: c.has_night_pricing || false,
  }));

  return success(categories);
}

// ── POST / — Create stock category ──────────────────────────────────

async function createCategory(
  req: Request,
  user: AuthUser,
): Promise<Response> {
  if (!["manager", "admin", "super_admin", "org_admin"].includes(user.role)) {
    return error("Insufficient permissions. Manager role or above required.", 403);
  }

  const { valid, errors, data: body } = await validateBody(req, {
    name: { required: true, type: "string", minLength: 1 },
  });

  if (!valid) return error(errors.join(", "), 400);

  const db = getSupabase();

  // Check for duplicate name
  const { data: existing } = await db
    .from("stock_categories")
    .select("id")
    .ilike("name", body.name as string)
    .maybeSingle();

  if (existing) {
    return error(`Stock category "${body.name}" already exists.`, 409);
  }

  const insertData: Record<string, any> = {
    name: body.name,
    type: (body.type as string) || "both",
    icon: (body.icon as string) || null,
    has_night_pricing: (body.hasNightPricing as boolean) || false,
  };

  const { data: cat, error: insertErr } = await db
    .from("stock_categories")
    .insert(insertData)
    .select()
    .single();

  if (insertErr) return error(insertErr.message, 500);

  return success(
    {
      id: cat.id,
      name: cat.name,
      type: cat.type,
      icon: cat.icon,
      hasNightPricing: cat.has_night_pricing,
    },
    201,
  );
}

// ── Main Router ─────────────────────────────────────────────────────

const handler = withAuth(async (req: Request, user: AuthUser) => {
  const method = req.method;

  try {
    if (method === "GET") {
      return await listCategories(user.outletId);
    }

    if (method === "POST") {
      return await createCategory(req, user);
    }

    return error(`Method ${method} not allowed.`, 405);
  } catch (e) {
    console.error("[stock-categories] Unhandled error:", e);
    return error("Internal server error.", 500);
  }
});

serve(async (req: Request) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  return handler(req);
});
