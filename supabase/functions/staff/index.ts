// supabase/functions/staff/index.ts
// Staff CRUD Edge Function
// Handles: GET /, POST /, PUT /:id

import { serve } from "https://deno.land/std@0.208.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";
import { withAuth, hashPin, type AuthUser } from "../_shared/auth.ts";
import { validateBody } from "../_shared/validate.ts";
import { success, error } from "../_shared/response.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const VALID_ROLES = ["waiter", "captain", "manager", "admin", "super_admin", "org_admin"];

function getSupabase() {
  return createClient(supabaseUrl, supabaseServiceKey);
}

/** Parse route: returns { id } or {} */
function parseRoute(url: URL): { id?: string } {
  const parts = url.pathname.split("/").filter(Boolean);
  // parts[0] = "staff", parts[1] = id (optional)
  if (parts.length >= 2) {
    return { id: parts[1] };
  }
  return {};
}

/** GET / — List staff for outlet */
async function listStaff(outletId: string): Promise<Response> {
  const db = getSupabase();

  const { data, error: dbError } = await db
    .from("staff")
    .select("*")
    .eq("outlet_id", outletId)
    .order("name", { ascending: true });

  if (dbError) {
    return error(dbError.message, 500);
  }

  const staff = (data || []).map((s: any) => ({
    id: s.id,
    name: s.name,
    phone: s.phone || "",
    role: s.role,
    isActive: s.is_active,
    outletId: s.outlet_id,
  }));

  return success(staff);
}

/** POST / — Create staff member (admin role required) */
async function createStaff(
  req: Request,
  outletId: string,
  role: string,
): Promise<Response> {
  // Admin role required for creating staff
  if (!["admin", "super_admin", "org_admin"].includes(role)) {
    return error("Insufficient permissions. Admin role required.", 403);
  }

  const body = await validateBody(req, {
    required: ["name", "phone", "role", "pin"],
    optional: ["is_active"],
  });

  if (body instanceof Response) return body;

  // Validate name
  if (!body.name || typeof body.name !== "string" || body.name.trim() === "") {
    return error("Staff name is required.", 400);
  }

  // Validate role
  if (!VALID_ROLES.includes(body.role)) {
    return error(
      `Invalid role "${body.role}". Must be one of: ${VALID_ROLES.join(", ")}`,
      400,
    );
  }

  // Validate PIN format (typically 4-6 digits)
  if (!body.pin || typeof body.pin !== "string" || body.pin.trim() === "") {
    return error("PIN is required.", 400);
  }

  const db = getSupabase();

  // Check for duplicate phone within outlet
  if (body.phone && body.phone.trim() !== "") {
    const { data: existingPhone } = await db
      .from("staff")
      .select("id")
      .eq("outlet_id", outletId)
      .eq("phone", body.phone.trim())
      .maybeSingle();

    if (existingPhone) {
      return error("A staff member with this phone number already exists.", 409);
    }
  }

  // Hash the PIN before storage and duplicate check
  const hashedPin = await hashPin(body.pin.trim());

  // Check for duplicate PIN within outlet (compare hashed values)
  const { data: existingPin } = await db
    .from("staff")
    .select("id")
    .eq("outlet_id", outletId)
    .eq("pin", hashedPin)
    .eq("is_active", true)
    .maybeSingle();

  if (existingPin) {
    return error("This PIN is already in use by another active staff member.", 409);
  }

  const { data: newStaff, error: insertErr } = await db
    .from("staff")
    .insert({
      name: body.name.trim(),
      phone: body.phone?.trim() || "",
      role: body.role,
      pin: hashedPin,
      outlet_id: outletId,
      is_active: body.is_active ?? true,
    })
    .select()
    .single();

  if (insertErr) {
    return error(insertErr.message, 500);
  }

  return success(
    {
      id: newStaff.id,
      name: newStaff.name,
      phone: newStaff.phone,
      role: newStaff.role,
      isActive: newStaff.is_active,
      outletId: newStaff.outlet_id,
    },
    201,
  );
}

/** PUT /:id — Update staff details (admin role required) */
async function updateStaff(
  req: Request,
  staffId: string,
  outletId: string,
  role: string,
): Promise<Response> {
  if (!["admin", "super_admin", "org_admin"].includes(role)) {
    return error("Insufficient permissions. Admin role required.", 403);
  }

  const body = await validateBody(req, {
    optional: ["name", "phone", "role", "pin", "is_active"],
  });

  if (body instanceof Response) return body;

  // Validate role if provided
  if (body.role !== undefined && !VALID_ROLES.includes(body.role)) {
    return error(
      `Invalid role "${body.role}". Must be one of: ${VALID_ROLES.join(", ")}`,
      400,
    );
  }

  const db = getSupabase();

  // Build update payload
  const updates: Record<string, any> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.phone !== undefined) updates.phone = body.phone;
  if (body.role !== undefined) updates.role = body.role;
  if (body.pin !== undefined) updates.pin = await hashPin(body.pin.trim());
  if (body.is_active !== undefined) updates.is_active = body.is_active;

  if (Object.keys(updates).length === 0) {
    return error("No fields to update.", 400);
  }

  // If PIN is being changed, check for duplicate within outlet (compare hashed values)
  if (updates.pin) {
    const { data: existingPin } = await db
      .from("staff")
      .select("id")
      .eq("outlet_id", outletId)
      .eq("pin", updates.pin)
      .eq("is_active", true)
      .neq("id", staffId)
      .maybeSingle();

    if (existingPin) {
      return error("This PIN is already in use by another active staff member.", 409);
    }
  }

  // If phone is being changed, check for duplicate within outlet
  if (updates.phone && updates.phone.trim() !== "") {
    const { data: existingPhone } = await db
      .from("staff")
      .select("id")
      .eq("outlet_id", outletId)
      .eq("phone", updates.phone.trim())
      .neq("id", staffId)
      .maybeSingle();

    if (existingPhone) {
      return error("A staff member with this phone number already exists.", 409);
    }
  }

  const { data: updated, error: updateErr } = await db
    .from("staff")
    .update(updates)
    .eq("id", staffId)
    .eq("outlet_id", outletId)
    .select()
    .single();

  if (updateErr) {
    if (updateErr.code === "PGRST116") {
      return error("Staff member not found.", 404);
    }
    return error(updateErr.message, 500);
  }

  return success({
    id: updated.id,
    name: updated.name,
    phone: updated.phone,
    role: updated.role,
    isActive: updated.is_active,
    outletId: updated.outlet_id,
  });
}

serve(
  withAuth(async ({ req, user }): Promise<Response> => {
    const url = new URL(req.url);
    const { id } = parseRoute(url);
    const { outletId, role } = user;

    try {
      switch (req.method) {
        case "GET":
          return await listStaff(outletId);

        case "POST":
          if (id) return error("POST does not accept an ID in the URL.", 400);
          return await createStaff(req, outletId, role);

        case "PUT":
          if (!id) return error("PUT requires a staff ID in the URL.", 400);
          return await updateStaff(req, id, outletId, role);

        default:
          return error(`Method ${req.method} not allowed.`, 405);
      }
    } catch (e) {
      console.error("[staff] Unhandled error:", e);
      return error("Internal server error.", 500);
    }
  }),
);
