/**
 * Feedback Edge Function
 *
 * Routes:
 *   POST /feedback (action: "submit")  — Submit customer feedback
 *   GET  /feedback?from=DATE&to=DATE   — List feedback with filters
 *   GET  /feedback?action=summary      — Aggregate ratings summary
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

// ── POST — Submit Feedback ──────────────────────────────────────────
async function submitFeedback(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const { valid, errors, data: body } = await validateBody(req, {
    order_id: { type: "uuid" },
    customer_id: { type: "uuid" },
    rating: { required: true, type: "number", min: 1, max: 5 },
    food_rating: { type: "number", min: 1, max: 5 },
    service_rating: { type: "number", min: 1, max: 5 },
    comment: { type: "string", maxLength: 1000 },
    tags: { type: "array" },
  });

  if (!valid) return error(flattenErrors(errors), 400, errors, origin);

  const db = getSupabase();
  const { data, error: dbError } = await db
    .from("customer_feedback")
    .insert({
      outlet_id: user.outletId,
      order_id: body.order_id || null,
      customer_id: body.customer_id || null,
      rating: body.rating,
      food_rating: body.food_rating || null,
      service_rating: body.service_rating || null,
      comment: body.comment || null,
      tags: body.tags || [],
    })
    .select()
    .single();

  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success(data, 201, origin);
}

// ── GET — List Feedback ─────────────────────────────────────────────
async function listFeedback(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const minRating = url.searchParams.get("min_rating");
  const page = parseInt(url.searchParams.get("page") || "1");
  const limit = Math.min(parseInt(url.searchParams.get("limit") || "50"), 100);
  const offset = (page - 1) * limit;

  const db = getSupabase();
  let query = db
    .from("customer_feedback")
    .select("*", { count: "exact" })
    .eq("outlet_id", user.outletId)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (from) query = query.gte("created_at", from);
  if (to) query = query.lte("created_at", to);
  if (minRating) query = query.gte("rating", parseInt(minRating));

  const { data, error: dbError, count } = await query;
  if (dbError) return error(dbError.message, 500, undefined, origin);
  return success({ feedback: data || [], total: count || 0, page, limit }, 200, origin);
}

// ── GET — Ratings Summary ───────────────────────────────────────────
async function getRatingsSummary(req: Request, user: AuthUser): Promise<Response> {
  const origin = req.headers.get("Origin");
  const url = new URL(req.url);
  const days = parseInt(url.searchParams.get("days") || "30");

  const db = getSupabase();
  const since = new Date(Date.now() - days * 86400000).toISOString();

  const { data, error: dbError } = await db
    .from("customer_feedback")
    .select("rating, food_rating, service_rating, tags")
    .eq("outlet_id", user.outletId)
    .gte("created_at", since);

  if (dbError) return error(dbError.message, 500, undefined, origin);

  const entries = data || [];
  const total = entries.length;

  if (total === 0) {
    return success({
      total_reviews: 0,
      avg_rating: 0,
      avg_food_rating: 0,
      avg_service_rating: 0,
      distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      top_tags: [],
    }, 200, origin);
  }

  const avgRating = entries.reduce((s, e) => s + (e.rating || 0), 0) / total;
  const foodEntries = entries.filter((e) => e.food_rating);
  const serviceEntries = entries.filter((e) => e.service_rating);
  const avgFood = foodEntries.length > 0
    ? foodEntries.reduce((s, e) => s + e.food_rating, 0) / foodEntries.length
    : 0;
  const avgService = serviceEntries.length > 0
    ? serviceEntries.reduce((s, e) => s + e.service_rating, 0) / serviceEntries.length
    : 0;

  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  entries.forEach((e) => {
    if (e.rating >= 1 && e.rating <= 5) distribution[e.rating]++;
  });

  // Count tags
  const tagCounts: Record<string, number> = {};
  entries.forEach((e) => {
    if (e.tags && Array.isArray(e.tags)) {
      e.tags.forEach((tag: string) => {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      });
    }
  });
  const topTags = Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([tag, count]) => ({ tag, count }));

  return success({
    total_reviews: total,
    avg_rating: Math.round(avgRating * 10) / 10,
    avg_food_rating: Math.round(avgFood * 10) / 10,
    avg_service_rating: Math.round(avgService * 10) / 10,
    distribution,
    top_tags: topTags,
  }, 200, origin);
}

// ── Router ──────────────────────────────────────────────────────────
serve(
  withAuth(async ({ req, user }) => {
    const origin = req.headers.get("Origin");
    const url = new URL(req.url);
    const action = url.searchParams.get("action");

    if (req.method === "GET") {
      if (action === "summary") return getRatingsSummary(req, user);
      return listFeedback(req, user);
    }

    if (req.method === "POST") {
      const clone = req.clone();
      let body: Record<string, unknown>;
      try {
        body = await clone.json();
      } catch {
        return error("Invalid JSON body", 400, undefined, origin);
      }

      const postAction = body.action as string;
      if (postAction === "submit") return submitFeedback(req, user);
      return error(`Unknown action: ${postAction}`, 400, undefined, origin);
    }

    return error("Method not allowed", 405, undefined, origin);
  }),
);
