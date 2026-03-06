---
phase: "04-inventory-waste-management"
plan: "04-01"
subsystem: "inventory"
tags: [inventory, waste-management, modal, rls-fix, api]
dependency_graph:
  requires: []
  provides: [waste-logging-ui, logWastage-rls-fix]
  affects: [apps/web_dashboard/app/lib/api.ts, apps/web_dashboard/app/(authenticated)/inventory/page.tsx]
tech_stack:
  added: []
  patterns: [modal-pattern, localStorage-user-context, ensureSession-pattern]
key_files:
  created:
    - supabase/migrations/20260306600000_wastage_outlet_id_fix.sql
  modified:
    - apps/web_dashboard/app/lib/api.ts
    - apps/web_dashboard/app/(authenticated)/inventory/page.tsx
decisions:
  - "Pass outletId from UI (localStorage maa_user) rather than reading from JWT in api.ts — simpler and consistent with existing auth pattern"
  - "WasteLogModal is a function component in the same file as InventoryPage — consistent with all other modal components in that file"
  - "Quantity warning shown when waste exceeds current stock but not blocked — staff may need to log wastage of items already partially sold"
metrics:
  duration: "3 minutes"
  completed: "2026-03-06T09:42:52Z"
  tasks_completed: 4
  files_changed: 3
---

# Phase 4 Plan 01: logWastage Fix + Log Waste Button + WasteLogModal Summary

## One-liner

Fixed logWastage RLS silent failure by adding outlet_id + ensureSession, then added WasteLogModal with item selector, reason dropdown, and notes; wired to orange "Log Waste" button in inventory header.

## Tasks Completed

| # | Task | Commit | Files |
|---|------|--------|-------|
| 1 | Fix logWastage: add outlet_id + ensureSession | 34a1594 | apps/web_dashboard/app/lib/api.ts |
| 2 | Add WasteLogModal component | 3076945 | apps/web_dashboard/app/(authenticated)/inventory/page.tsx |
| 3 | Add Log Waste button + wire modal in InventoryPage | cbcf1a2 | apps/web_dashboard/app/(authenticated)/inventory/page.tsx |
| 4 | DB migration: outlet_id nullable safety net | 4cc94d7 | supabase/migrations/20260306600000_wastage_outlet_id_fix.sql |

## What Was Built

### logWastage Fix (api.ts)
The `logWastage` function previously inserted into `inventory_transactions` without `outlet_id`. Since RLS requires `outlet_id` to match the current outlet, this insert was silently blocked. The fix:
- Added `outletId?: string` to the data parameter
- Added `await ensureSession()` at function start (consistent with other protected functions in api.ts)
- Included `outlet_id: data.outletId || null` in the insert payload

### WasteLogModal Component
New `WasteLogModal` function component added at the bottom of `inventory/page.tsx`, following the same pattern as `RestockModal` and other modals:
- Item selector: searchable `<select>` sorted alphabetically, showing `name (currentStock unit)`
- Quantity: number input with unit hint and over-stock warning (non-blocking)
- Reason: dropdown with 6 options — Expired, Damaged, Spilled, Quality Issue, Overproduction, Other
- Notes: optional 2-row textarea
- Reads `maa_user` from localStorage for `outletId` and `id` (staffId)
- Calls `api.logWastage()` with all required fields
- Dark styling: `bg-slate-800 rounded-2xl fixed inset-0 backdrop`

### Log Waste Button + Modal Wiring
- Added `showWasteModal` state to `InventoryPage`
- Orange `bg-orange-600` "Log Waste" button added in the header button group (before Add Stock Item)
- `WasteLogModal` rendered conditionally at bottom of modals section
- `onSuccess` calls both `setShowWasteModal(false)` and `fetchStockItems()` to refresh the stock list

### DB Migration
`supabase/migrations/20260306600000_wastage_outlet_id_fix.sql` — ensures `outlet_id` column is nullable in `inventory_transactions` as a safety net for backwards compatibility.

## Verification

- [x] `logWastage` now includes `outlet_id` in the insert
- [x] `ensureSession()` called at start of `logWastage`
- [x] "Log Waste" button visible in inventory header (orange)
- [x] `WasteLogModal` component defined with item dropdown, quantity, reason, notes
- [x] Selecting item shows current stock and unit in quantity field hint
- [x] Submitting deducts from stock (via existing `increment_stock` RPC) and shows success toast
- [x] Stock list refreshes after waste is logged (fetchStockItems called in onSuccess)
- [x] Modal closes on success and on cancel

## Deviations from Plan

None — plan executed exactly as written. The quantity over-stock warning was added as a minor UX enhancement (Rule 2) since it provides useful feedback without blocking the submit.

## Self-Check: PASSED

- FOUND: apps/web_dashboard/app/lib/api.ts
- FOUND: apps/web_dashboard/app/(authenticated)/inventory/page.tsx
- FOUND: supabase/migrations/20260306600000_wastage_outlet_id_fix.sql
- All 4 task commits verified in git log (34a1594, 3076945, cbcf1a2, 4cc94d7)
