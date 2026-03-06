---
phase: 05-guest-cart-night-price-qty
plan: "02"
subsystem: database-schema, api-layer
tags: [migration, typescript, categories, products, night-surcharge, qty-limits]
dependency_graph:
  requires: []
  provides: [NIGHT-CAT-01, QTY-01, QTY-02, QTY-03]
  affects: [05-03-enforcement, 05-04-ui]
tech_stack:
  added: []
  patterns: [supabase-migration, camelCase-mapping, backward-compat-columns]
key_files:
  created:
    - supabase/migrations/20260307100000_category_night_surcharge_qty_limits.sql
  modified:
    - apps/web_dashboard/app/lib/api.ts
decisions:
  - "Kept min_order_qty (pos_min_qty) intact for backward compatibility rather than renaming"
  - "Used ADD COLUMN IF NOT EXISTS for migration idempotency"
  - "Used 'in data' check for nullable defaults (defaultGuestMaxQty, defaultPosMaxQty) to allow explicit null updates"
  - "Category.nightSurchargePct uses parseFloat to handle NUMERIC(5,2) returned as string from Supabase"
metrics:
  duration: "80 minutes"
  completed: "2026-03-06T13:20:00Z"
  tasks_completed: 2
  files_modified: 2
---

# Phase 05 Plan 02: DB Schema + API Types Foundation Summary

DB migration adding night surcharge percentage and guest/POS quantity limit columns to categories and products tables, with TypeScript interface and mapping updates in api.ts.

## What Was Built

### Task 1: DB Migration
Created `supabase/migrations/20260307100000_category_night_surcharge_qty_limits.sql` with:

**categories table additions:**
- `night_surcharge_pct NUMERIC(5,2) NOT NULL DEFAULT 0` — percentage surcharge during night hours
- `default_guest_min_qty INTEGER NOT NULL DEFAULT 1` — default min qty for guest orders
- `default_guest_max_qty INTEGER` (nullable) — default max qty for guest orders
- `default_pos_min_qty INTEGER NOT NULL DEFAULT 1` — default min qty for POS orders
- `default_pos_max_qty INTEGER` (nullable) — default max qty for POS orders

**products table additions:**
- `guest_min_qty INTEGER NOT NULL DEFAULT 1` — min qty per guest add-to-cart
- `guest_max_qty INTEGER` (nullable) — max qty per guest order line
- `pos_max_qty INTEGER` (nullable) — max qty per POS order line
- `min_order_qty` retained as-is (backward compat for pos_min_qty)

All columns use `ADD COLUMN IF NOT EXISTS` for idempotent deployment.

### Task 2: api.ts Updates

**Category interface** expanded from single-line to multi-field with 5 new optional fields.

**getCategories()** now maps all 5 new fields from DB columns including nullable defaults.

**updateCategory()** signature expanded to accept 5 new fields; body uses `'in data'` pattern for nullable fields so callers can explicitly set `null`.

**Product interface** gains `guestMinQty`, `guestMaxQty`, `posMaxQty` (after `minOrderQty`).

**getProducts()** maps 3 new product qty fields from DB.

## Verification Results

1. Migration column grep count: 6 (pass, > 0)
2. TypeScript error count unchanged: 67 lines (same as pre-existing baseline)
3. `nightSurchargePct` occurrences in api.ts: 4 (pass, >= 3 — interface, getter, updater signature, updater body)
4. `guestMinQty` in api.ts: present in getProducts mapping (line 91) and Product interface (line 2519)

## Commits

| Task | Commit | Description |
|------|--------|-------------|
| 1 | 9e25410 | feat(05-02): add DB migration for night surcharge pct and guest/POS qty limits |
| 2 | 2b5d170 | feat(05-02): update api.ts Category/Product interfaces and query mappings |

## Deviations from Plan

None - plan executed exactly as written.

## Self-Check: PASSED

- [x] `supabase/migrations/20260307100000_category_night_surcharge_qty_limits.sql` exists
- [x] `apps/web_dashboard/app/lib/api.ts` modified with all required fields
- [x] Commit 9e25410 exists
- [x] Commit 2b5d170 exists
- [x] No new TypeScript errors introduced
