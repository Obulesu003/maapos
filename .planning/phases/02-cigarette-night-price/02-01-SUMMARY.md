---
phase: 02-cigarette-night-price
plan: 01
subsystem: database
tags: [supabase, migrations, typescript, api, products]

# Dependency graph
requires: []
provides:
  - "DB migration adding min_order_qty integer column (NOT NULL DEFAULT 1) to products table"
  - "Product interface with minOrderQty optional number field"
  - "getProducts() returns minOrderQty mapped from min_order_qty column"
  - "createProduct() persists minOrderQty via both FormData and plain-object paths"
  - "updateProduct() conditionally patches min_order_qty via both code paths"
affects: [02-02, 02-03]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "ADD COLUMN IF NOT EXISTS for idempotent migrations"
    - "Dual-path handling (FormData vs plain object) in create/update product functions"

key-files:
  created:
    - supabase/migrations/20260306000001_add_min_order_qty.sql
  modified:
    - apps/web_dashboard/app/lib/api.ts

key-decisions:
  - "Used ADD COLUMN IF NOT EXISTS so migration is safe to re-run"
  - "Default 1 preserves existing behavior — value 1 means no restriction"
  - "minOrderQty is optional in the Product interface (backward compatible)"

patterns-established:
  - "snake_case DB columns mapped to camelCase in getProducts map callback"
  - "Both FormData and plain-object branches updated in sync for create/update"

requirements-completed: [MIN-QTY-01]

# Metrics
duration: 10min
completed: 2026-03-06
---

# Phase 2 Plan 01: DB Migration + api.ts Mapping for min_order_qty Summary

**Idempotent ALTER TABLE migration adding min_order_qty integer (DEFAULT 1) to products, plus full camelCase mapping across Product interface, getProducts, createProduct, and updateProduct**

## Performance

- **Duration:** ~10 min
- **Started:** 2026-03-06T11:10:00Z
- **Completed:** 2026-03-06T11:15:11Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments
- Migration file with `ADD COLUMN IF NOT EXISTS min_order_qty integer NOT NULL DEFAULT 1` — non-breaking for existing rows
- Product TypeScript interface updated with `minOrderQty?: number`
- `getProducts()` maps `p.min_order_qty || 1` in the snake-to-camel transform
- `createProduct()` writes `min_order_qty` in both FormData branch and plain-object branch
- `updateProduct()` conditionally patches `min_order_qty` in both FormData branch and plain-object branch

## Task Commits

Each task was committed atomically:

1. **Task 1: DB migration — add min_order_qty column** - `34cae02` (feat)
2. **Task 2: Update Product interface and API mapping functions** - `34cae02` (feat)

**Plan metadata:** (docs commit created below)

## Files Created/Modified
- `supabase/migrations/20260306000001_add_min_order_qty.sql` - Idempotent ALTER TABLE adding min_order_qty with DEFAULT 1
- `apps/web_dashboard/app/lib/api.ts` - Product interface + getProducts/createProduct/updateProduct mapping for 6 occurrences

## Decisions Made
- Tasks 1 and 2 were committed together in a single atomic commit `34cae02` since they form one cohesive data-layer change
- `ADD COLUMN IF NOT EXISTS` chosen over plain `ADD COLUMN` for safe re-runs
- Default value 1 (not 0 or null) so existing products silently get "no minimum" semantics without any data migration

## Deviations from Plan
None - plan executed exactly as written.

## Issues Encountered
None - both files created/updated correctly on first attempt.

## User Setup Required
The migration `20260306000001_add_min_order_qty.sql` must be applied to the production Supabase database. Run via:
```bash
supabase db push
```
Or apply manually in the Supabase SQL editor.

## Next Phase Readiness
- Data layer complete; Plan 02-02 can now add ProductModal UI field and enforce minOrderQty at POS and guest checkout
- `minOrderQty` is available on every product returned by `getProducts()` — consumers can read it immediately

---
*Phase: 02-cigarette-night-price*
*Completed: 2026-03-06*
