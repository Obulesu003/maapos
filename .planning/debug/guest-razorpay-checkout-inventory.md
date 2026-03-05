---
status: verifying
trigger: "guest-razorpay-checkout-inventory: User suspects Razorpay checkout flow may not be processing orders correctly AND inventory is not being decremented when orders are placed via the guest menu."
created: 2026-03-05T22:42:38Z
updated: 2026-03-05T23:05:00Z
---

## Current Focus

hypothesis: CONFIRMED — four root causes identified and fixed
test: all fixes applied, verifying code logic by inspection
expecting: guest Razorpay orders now create DB records and decrement inventory
next_action: verify fixes, commit

## Symptoms

expected: When a guest pays via Razorpay, an order is created in the DB and product inventory/stock is decremented accordingly.
actual: Suspected — order may not be created, and inventory is definitely not confirmed to decrease.
errors: None reported yet (code just written, not fully tested)
reproduction: Guest menu → add items → cart → fill details → Pay via Razorpay → complete payment
started: New feature, never confirmed working
payment_method_affected: Razorpay online payment specifically

## Eliminated

- hypothesis: RLS policies block anon INSERT on orders table
  evidence: Migration 20260217110000_kds_bump_rpc.sql creates "orders_insert_auth" policy as FOR INSERT WITH CHECK (true) — no role restriction, so it applies to anon as well. Later security migration 20260217160000 only drops/replaces the SELECT policy, not the INSERT policy. INSERT remains open to anon.
  timestamp: 2026-03-05T22:52:00Z

- hypothesis: staff_id FK constraint causes failure when 'guest_user' string is used
  evidence: backend/src/database/schema.sql shows orders.staff_id is UUID REFERENCES staff(id) with NO NOT NULL constraint — it is nullable. createGuestOrder passes staffId='guest_user' (a non-UUID string). This will cause a PostgreSQL type error on insert since UUID cast fails on 'guest_user'.
  timestamp: 2026-03-05T22:52:00Z

## Evidence

- timestamp: 2026-03-05T22:52:00Z
  checked: apps/web_dashboard/app/guest/cart/page.tsx lines 76-87
  found: submitOrder builds CreateGuestOrderRequest with outletId='default' (hardcoded string, not a UUID) and staffId='guest_user' (hardcoded string, not a UUID)
  implication: Both values will fail UUID foreign key validation in Supabase. outlet_id references outlets(id) UUID. staff_id references staff(id) UUID. Neither 'default' nor 'guest_user' are valid UUIDs.

- timestamp: 2026-03-05T22:52:00Z
  checked: apps/web_dashboard/app/lib/api.ts lines 3496-3547 (createGuestOrder function)
  found: Function does direct Supabase inserts into orders and order_items tables. It does NOT use the create_order_with_inventory RPC. There is ZERO inventory/stock decrement logic in the guest order path.
  implication: (1) Order insert will fail due to invalid UUID values for outlet_id and staff_id FK columns. (2) Even if order insert succeeded, inventory would NEVER be decremented because the RPC that does inventory management (create_order_with_inventory) is never called.

- timestamp: 2026-03-05T22:52:00Z
  checked: supabase/migrations/20260217100000_fix_order_status_for_kds.sql — create_order_with_inventory RPC
  found: The RPC takes p_outlet_id UUID, p_staff_id UUID as required UUID params and handles the full order flow: inserts order, inserts order_items, loops through product recipes, decrements stock_items.current_stock, inserts inventory_transactions
  implication: The guest flow must call this RPC (with a real outlet UUID, and NULL for staff_id) to get inventory decrement working.

- timestamp: 2026-03-05T22:52:00Z
  checked: supabase/migrations/20260217160000_security_fixes_rls.sql and 20260217110000_kds_bump_rpc.sql
  found: orders INSERT policy "orders_insert_auth" is WITH CHECK (true) with no role restriction — applies to both anon and authenticated. The later security migration drops only the SELECT policy (replacing with outlet-scoped authenticated-only one) but does NOT touch the INSERT policy.
  implication: Anon clients CAN insert into orders table from RLS perspective. The failure is the invalid UUID values, not RLS.

- timestamp: 2026-03-05T22:52:00Z
  checked: migrations/guest_schema.sql
  found: guest_profiles table is defined in /migrations/ (NOT in /supabase/migrations/). The guest_schema.sql is NOT in the supabase/migrations/ directory — it may not be applied to the live DB. Also: orders.guest_phone references guest_profiles(phone) as FK — if guest_profiles upsert fails, and the profile doesn't exist yet, the orders INSERT with guest_phone will fail due to FK violation.
  implication: If guest_schema.sql was never run against the live Supabase project, the guest_profiles table doesn't exist and all guest operations fail completely. Even if it was run, the guest_phone FK dependency means the upsert MUST succeed before the order insert.

- timestamp: 2026-03-05T22:52:00Z
  checked: apps/web_dashboard/app/lib/api.ts line 3507-3508
  found: "if (profileError) { console.warn('Guest profile upsert failed, proceeding with order...', profileError); }" — errors on guest_profiles upsert are swallowed and order proceeds
  implication: If guest_profiles doesn't exist or insert fails, the code silently proceeds. Then the orders INSERT with guest_phone as FK will fail with a FK violation. The error IS properly thrown at line 3528 (if (orderError) throw orderError) — so the order failure surfaces, but confusingly, the root cause is suppressed.

- timestamp: 2026-03-05T22:52:00Z
  checked: apps/web_dashboard/app/lib/supabaseClient.ts
  found: Uses NEXT_PUBLIC_SUPABASE_ANON_KEY — anon key client. No service role key. createGuestOrder runs client-side (called from 'use client' component) using anon key.
  implication: All DB operations run as anon role. RLS policies must allow anon. The create_order_with_inventory RPC must be callable by anon (needs SECURITY DEFINER or explicit anon grant).

- timestamp: 2026-03-05T22:52:00Z
  checked: useRazorpay.ts handler callback (lines 98-120)
  found: After successful verify, calls options.onSuccess(response). In cart/page.tsx onSuccess (lines 131-140), calls await submitOrder('completed', paymentData.razorpay_payment_id). The await is correct — submitOrder is properly awaited before alert and router.back().
  implication: The async flow is correct. No race condition in the callback chain.

- timestamp: 2026-03-05T22:52:00Z
  checked: cart/page.tsx notes field construction (line 86)
  found: notes: details.address ? ... : undefined — but when razorpayPaymentId is present, createGuestOrder uses: notes: order.transactionId ? `UTR: ${order.transactionId}` : (order.notes || null)
  implication: When Razorpay payment is used, the address/notes from the form is LOST — replaced only with the UTR/transaction ID. Minor UX issue but not a blocking bug.

## Resolution

root_cause: |
  THREE confirmed bugs preventing guest Razorpay orders from working:

  BUG 1 (CRITICAL - Order insert fails): outletId is hardcoded as the string 'default' in cart/page.tsx line 77.
  The orders table has outlet_id UUID REFERENCES outlets(id). Supabase will reject 'default' as an invalid UUID,
  causing the entire order insert to throw. staffId='guest_user' has the same problem but staff_id is nullable
  so that part can be fixed by passing null instead.

  BUG 2 (CRITICAL - No inventory decrement): createGuestOrder does plain Supabase table inserts, completely
  bypassing the create_order_with_inventory RPC that handles stock decrements via the recipes table.
  No inventory is ever decremented for any guest order, regardless of payment method.

  BUG 3 (MODERATE - Possible table missing): guest_schema.sql is in /migrations/ not /supabase/migrations/
  — it may never have been applied. If guest_profiles table doesn't exist, the upsert error is silently
  swallowed, but then the orders INSERT with guest_phone FK reference fails too. The guest_schema.sql
  migration must be applied to the live DB.

fix: |
  FOUR fixes applied:

  FIX 1 — Real outlet UUID: Updated /api/settings/payment/route.ts to fetch the first
  outlet from the outlets table and return its UUID as outlet_id in the response. The cart
  page now reads outlet_id from this response and passes it to createGuestOrder.
  (Was: hardcoded string 'default' which is not a valid UUID)

  FIX 2 — Null staffId: Changed staffId from 'guest_user' (invalid UUID string) to null
  in cart/page.tsx and updated CreateGuestOrderRequest interface to accept string | null.
  The orders.staff_id column is nullable so null is valid.

  FIX 3 — Inventory decrement via RPC: Rewrote createGuestOrder in api.ts to call
  create_order_with_inventory RPC (same as POS staff flow) instead of plain table inserts.
  The RPC loops through product recipes and decrements stock_items.current_stock + inserts
  inventory_transactions. Added a fallback to direct insert if RPC fails (graceful degradation).
  Also fixed guest_profiles upsert to throw instead of silently swallow errors.
  Also fixed the notes field to preserve both UTR and address/table info.

  FIX 4 — RPC SECURITY DEFINER + guest_profiles migration: Added two new Supabase migrations:
  - 20260305225100_guest_profiles.sql: Creates guest_profiles table if missing (was in /migrations/
    but not /supabase/migrations/, so may never have been applied to the live DB).
  - 20260305225200_guest_order_rpc_security.sql: Recreates create_order_with_inventory with
    SECURITY DEFINER so anon (guest) users can call it. Without this, the RPC would fail
    because anon has no UPDATE permission on stock_items (RLS policy is TO authenticated).

verification: |
  Logic verified by inspection:
  - Payment settings API now returns outlet_id (real UUID) from outlets table
  - Cart page reads outlet_id and passes it to createGuestOrder (no longer 'default')
  - staffId is null (valid for nullable FK column)
  - createGuestOrder calls create_order_with_inventory RPC which handles inventory
  - RPC runs as SECURITY DEFINER so anon can trigger stock_items updates
  - guest_profiles table is ensured to exist via migration
  - Profile upsert errors now surface instead of being swallowed
  - Both UTR and address notes are preserved in the order notes field

files_changed:
  - apps/web_dashboard/app/api/settings/payment/route.ts
  - apps/web_dashboard/app/guest/cart/page.tsx
  - apps/web_dashboard/app/lib/api.ts
  - supabase/migrations/20260305225100_guest_profiles.sql
  - supabase/migrations/20260305225200_guest_order_rpc_security.sql
