/**
 * Auth Edge Function for MAA POS Enterprise.
 *
 * Routes:
 *   POST /auth/login      — Phone + PIN + outlet login, creates Supabase Auth session
 *   POST /auth/logout     — Invalidate current session
 *   GET  /auth/me         — Return current user info from JWT
 *   POST /auth/verify-pin — Verify PIN for sensitive actions (voids, refunds)
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors, corsHeaders } from "../_shared/cors.ts";
import { success, error } from "../_shared/response.ts";
import { validateBody } from "../_shared/validate.ts";
import { verifyAuth, getAdminClient, type AuthUser } from "../_shared/auth.ts";
import {
  checkRateLimit,
  getClientIp,
  rateLimitHeaders,
  AUTH_RATE_LIMIT,
  PIN_RATE_LIMIT,
} from "../_shared/rate-limit.ts";
import { crypto } from "https://deno.land/std@0.208.0/crypto/mod.ts";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Hash a PIN using SHA-256 for comparison with stored hashes.
 * The staff table stores hashed PINs (or plain for legacy — we handle both).
 */
async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(pin);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Compare a plain PIN against a stored value.
 * Supports both hashed (SHA-256 hex) and legacy plain-text PINs.
 */
async function verifyPin(plainPin: string, storedPin: string): Promise<boolean> {
  // If stored PIN looks like a SHA-256 hash (64 hex chars), compare hashes
  if (/^[0-9a-f]{64}$/i.test(storedPin)) {
    const hashed = await hashPin(plainPin);
    return hashed === storedPin.toLowerCase();
  }
  // Legacy: plain-text comparison
  return plainPin === storedPin;
}

// ---------------------------------------------------------------------------
// Route handlers
// ---------------------------------------------------------------------------

/**
 * POST /auth/login
 * Accept phone + pin + outletId, validate against staff table,
 * create (or sign-in to) a Supabase Auth account with custom claims.
 */
async function handleLogin(req: Request, origin: string | null): Promise<Response> {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`login:${ip}`, AUTH_RATE_LIMIT);
  if (!rl.allowed) {
    return error("Too many login attempts. Please try again later.", 429, undefined, origin);
  }

  const { valid, errors, data } = await validateBody(req, {
    phone: { type: "string", required: true, minLength: 4, maxLength: 20 },
    pin: { type: "string", required: true, minLength: 1, maxLength: 10 },
    outletId: { type: "uuid", required: true },
  });

  if (!valid) {
    return error("Validation failed", 400, errors, origin);
  }

  const { phone, pin, outletId } = data as {
    phone: string;
    pin: string;
    outletId: string;
  };

  const adminClient = getAdminClient();

  // 1. Find the staff member by phone + outlet
  const { data: staff, error: staffError } = await adminClient
    .from("staff")
    .select("id, name, phone, pin, role, is_active, outlet_id")
    .eq("phone", phone)
    .eq("outlet_id", outletId)
    .single();

  if (staffError || !staff) {
    return error("Invalid credentials", 401, undefined, origin);
  }

  if (!staff.is_active) {
    return error("Account is disabled. Contact your manager.", 403, undefined, origin);
  }

  // 2. Verify PIN
  const pinValid = await verifyPin(pin, staff.pin);
  if (!pinValid) {
    return error("Invalid credentials", 401, undefined, origin);
  }

  // 3. Create or sign in to Supabase Auth
  // We use phone-based auth with a generated password derived from staff ID
  const email = `staff-${staff.id}@maapos.internal`;
  const password = `maa_${staff.id}_${staff.pin}`;

  // Try to sign in first
  let authUser;
  const { data: signInData, error: signInError } =
    await adminClient.auth.signInWithPassword({ email, password });

  if (signInError) {
    // User doesn't exist in Supabase Auth yet — create them
    const { data: signUpData, error: signUpError } =
      await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          staff_id: staff.id,
          outlet_id: staff.outlet_id,
          role: staff.role,
          name: staff.name,
          phone: staff.phone,
        },
        app_metadata: {
          staff_id: staff.id,
          outlet_id: staff.outlet_id,
          role: staff.role,
        },
      });

    if (signUpError || !signUpData.user) {
      console.error("Auth signup error:", signUpError);
      return error("Authentication failed", 500, undefined, origin);
    }

    // Now sign in to get a session
    const { data: newSignIn, error: newSignInError } =
      await adminClient.auth.signInWithPassword({ email, password });

    if (newSignInError || !newSignIn.session) {
      console.error("Auth signin error:", newSignInError);
      return error("Authentication failed", 500, undefined, origin);
    }

    authUser = newSignIn;
  } else {
    authUser = signInData;

    // Update metadata in case role/outlet changed
    await adminClient.auth.admin.updateUserById(authUser.user!.id, {
      user_metadata: {
        staff_id: staff.id,
        outlet_id: staff.outlet_id,
        role: staff.role,
        name: staff.name,
        phone: staff.phone,
      },
      app_metadata: {
        staff_id: staff.id,
        outlet_id: staff.outlet_id,
        role: staff.role,
      },
    });
  }

  // 4. Record session in sessions table
  if (authUser.session) {
    await adminClient.from("sessions").insert({
      staff_id: staff.id,
      outlet_id: staff.outlet_id,
      token_hash: (await hashPin(authUser.session.access_token)).slice(0, 32),
      device_info: req.headers.get("User-Agent") || "unknown",
      ip_address: ip,
      expires_at: new Date(
        Date.now() + (authUser.session.expires_in || 3600) * 1000,
      ).toISOString(),
    }).then(({ error: sessionError }) => {
      if (sessionError) {
        console.error("Session insert error (non-fatal):", sessionError);
      }
    });

    // 5. Update last_active_at on staff
    await adminClient
      .from("staff")
      .update({ last_active_at: new Date().toISOString() })
      .eq("id", staff.id);

    // 6. Enforce session limit — remove oldest sessions beyond the limit
    const { data: staffRow } = await adminClient
      .from("staff")
      .select("session_limit")
      .eq("id", staff.id)
      .single();

    const sessionLimit = staffRow?.session_limit || 3;

    const { data: activeSessions } = await adminClient
      .from("sessions")
      .select("id")
      .eq("staff_id", staff.id)
      .eq("is_active", true)
      .order("created_at", { ascending: true });

    if (activeSessions && activeSessions.length > sessionLimit) {
      const toRevoke = activeSessions
        .slice(0, activeSessions.length - sessionLimit)
        .map((s: { id: string }) => s.id);

      await adminClient
        .from("sessions")
        .update({ is_active: false, revoked_at: new Date().toISOString() })
        .in("id", toRevoke);
    }
  }

  return success(
    {
      session: {
        access_token: authUser.session!.access_token,
        refresh_token: authUser.session!.refresh_token,
        expires_in: authUser.session!.expires_in,
        expires_at: authUser.session!.expires_at,
      },
      user: {
        id: staff.id,
        name: staff.name,
        phone: staff.phone,
        role: staff.role,
        outletId: staff.outlet_id,
      },
    },
    200,
    origin,
  );
}

/**
 * POST /auth/logout
 * Invalidate the current session.
 */
async function handleLogout(req: Request, origin: string | null): Promise<Response> {
  const user = await verifyAuth(req);
  if (!user) {
    return error("Unauthorized", 401, undefined, origin);
  }

  const adminClient = getAdminClient();
  const jwt = (
    req.headers.get("Authorization") || req.headers.get("authorization") || ""
  ).replace("Bearer ", "");

  // Sign out from Supabase Auth
  // Use admin API to revoke all sessions for this user (or just current)
  const tokenHash = (await hashPin(jwt)).slice(0, 32);

  // Mark session as revoked in our sessions table
  await adminClient
    .from("sessions")
    .update({ is_active: false, revoked_at: new Date().toISOString() })
    .eq("staff_id", user.staffId)
    .eq("token_hash", tokenHash);

  // Also sign out from Supabase Auth
  await adminClient.auth.admin.signOut(jwt).catch(() => {
    // Non-fatal — token may already be expired
  });

  return success({ message: "Logged out successfully" }, 200, origin);
}

/**
 * GET /auth/me
 * Return current user info from the JWT.
 */
async function handleMe(req: Request, origin: string | null): Promise<Response> {
  const user = await verifyAuth(req);
  if (!user) {
    return error("Unauthorized", 401, undefined, origin);
  }

  const adminClient = getAdminClient();

  // Fetch full staff details
  const { data: staff, error: staffError } = await adminClient
    .from("staff")
    .select(
      "id, name, phone, email, role, is_active, outlet_id, mfa_enabled, last_active_at",
    )
    .eq("id", user.staffId)
    .single();

  if (staffError || !staff) {
    // Return basic info from JWT if staff lookup fails
    return success(
      {
        id: user.staffId,
        name: user.name || "",
        role: user.role,
        outletId: user.outletId,
      },
      200,
      origin,
    );
  }

  // Update last_active_at
  await adminClient
    .from("staff")
    .update({ last_active_at: new Date().toISOString() })
    .eq("id", staff.id);

  return success(
    {
      id: staff.id,
      name: staff.name,
      phone: staff.phone,
      email: staff.email,
      role: staff.role,
      outletId: staff.outlet_id,
      mfaEnabled: staff.mfa_enabled,
      lastActiveAt: staff.last_active_at,
    },
    200,
    origin,
  );
}

/**
 * POST /auth/verify-pin
 * Verify PIN for sensitive actions (voids, refunds, discounts).
 * Requires an authenticated session + the staff's PIN.
 */
async function handleVerifyPin(
  req: Request,
  origin: string | null,
): Promise<Response> {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`verify-pin:${ip}`, PIN_RATE_LIMIT);
  if (!rl.allowed) {
    return error("Too many PIN attempts. Please try again later.", 429, undefined, origin);
  }

  const user = await verifyAuth(req);
  if (!user) {
    return error("Unauthorized", 401, undefined, origin);
  }

  const { valid, errors, data } = await validateBody(req, {
    pin: { type: "string", required: true, minLength: 1, maxLength: 10 },
    action: {
      type: "string",
      required: true,
      enum: ["void", "refund", "discount", "price_override", "close_shift", "delete"],
    },
  });

  if (!valid) {
    return error("Validation failed", 400, errors, origin);
  }

  const { pin, action } = data as { pin: string; action: string };
  const adminClient = getAdminClient();

  // Fetch stored PIN for the current staff member
  const { data: staff, error: staffError } = await adminClient
    .from("staff")
    .select("id, pin, role")
    .eq("id", user.staffId)
    .single();

  if (staffError || !staff) {
    return error("Staff member not found", 404, undefined, origin);
  }

  const pinValid = await verifyPin(pin, staff.pin);
  if (!pinValid) {
    return error("Invalid PIN", 403, undefined, origin);
  }

  // Check role-based permission for the action
  const rolePermissions: Record<string, string[]> = {
    owner: ["void", "refund", "discount", "price_override", "close_shift", "delete"],
    manager: ["void", "refund", "discount", "price_override", "close_shift", "delete"],
    captain: ["void", "refund", "discount", "close_shift"],
    waiter: ["discount"],
    bartender: ["discount"],
    kitchen: [],
  };

  const allowed = rolePermissions[staff.role] || [];
  if (!allowed.includes(action)) {
    return error(
      `Your role (${staff.role}) does not have permission for ${action}`,
      403,
      undefined,
      origin,
    );
  }

  return success(
    {
      verified: true,
      action,
      staffId: staff.id,
      role: staff.role,
    },
    200,
    origin,
  );
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

Deno.serve(async (req: Request): Promise<Response> => {
  // CORS preflight
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/auth/, "").replace(/\/$/, "") || "/";
  const method = req.method;

  try {
    // POST /auth/login
    if (method === "POST" && (path === "/login" || path === "/")) {
      return await handleLogin(req, origin);
    }

    // POST /auth/logout
    if (method === "POST" && path === "/logout") {
      return await handleLogout(req, origin);
    }

    // GET /auth/me
    if (method === "GET" && path === "/me") {
      return await handleMe(req, origin);
    }

    // POST /auth/verify-pin
    if (method === "POST" && path === "/verify-pin") {
      return await handleVerifyPin(req, origin);
    }

    return error(`Not found: ${method} ${path}`, 404, undefined, origin);
  } catch (err) {
    console.error("Unhandled auth error:", err);
    return error("Internal server error", 500, undefined, origin);
  }
});
