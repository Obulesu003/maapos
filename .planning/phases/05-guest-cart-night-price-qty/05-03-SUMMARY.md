---
phase: 05-guest-cart-night-price-qty
plan: "03"
subsystem: admin-settings, pos, guest-cart
tags: [night-surcharge, categories, settings-ui, pos, guest-cart]
dependency_graph:
  requires: ["05-02"]
  provides: ["categories-tab-ui", "pos-night-pct", "guest-cart-night-surcharge"]
  affects: ["admin-settings", "pos-page", "guest-cart-page"]
tech_stack:
  added: []
  patterns: ["per-category night surcharge %", "env-var-based night time detection", "public api route"]
key_files:
  created:
    - apps/web_dashboard/app/api/guest/categories/route.ts
  modified:
    - apps/web_dashboard/app/(authenticated)/admin/settings/page.tsx
    - apps/web_dashboard/app/(authenticated)/pos/page.tsx
    - apps/web_dashboard/app/guest/cart/page.tsx
decisions:
  - "Used dynamic import for updateCategory in settings handler to avoid circular deps"
  - "Guest cart uses raw night_surcharge_pct field from API (snake_case) since it comes from the public route directly"
  - "Pre-existing TypeScript errors in settings page (operatingHours) and guest cart (Razorpay type mismatch) were not introduced by this plan"
metrics:
  duration: "4 minutes"
  completed: "2026-03-06T13:27:22Z"
  tasks_completed: 2
  tasks_total: 3
  files_created: 1
  files_modified: 3
---

# Phase 05 Plan 03: Night Surcharge Configuration UI and Wiring Summary

**One-liner:** Category night surcharge % admin UI + POS/guest-cart per-category % calculation replacing fixed per-product Rs.

## Tasks Completed

### Task 1: Add Categories tab to Settings with night surcharge % inputs
- Added `'categories'` to the `activeTab` union type
- Added Categories tab entry in the `tabs` array
- Added `categories`, `categoryNightPct`, `isSavingCategoryPct` state
- Extended `loadSettings()` to load all categories from Supabase with `nightSurchargePct`
- Added `handleSaveCategoryNightPct()` calling `updateCategory(id, { nightSurchargePct })`
- Added Categories tab panel JSX with per-category night surcharge % number inputs and Save buttons

### Task 2: Update POS calculateTotals() + add night surcharge to guest cart
- **POS:** Replaced per-product `item.nightSurcharge * item.quantity` reduce with `categories.find(c => c.id === item.categoryId)?.nightSurchargePct / 100 * item.unitPrice * item.quantity`
- **Guest Cart:** Added `isNightTime` state with NEXT_PUBLIC_NIGHT_START/END_HOUR env-var detection on mount
- **Guest Cart:** Added `guestCategories` state loaded from `/api/guest/categories` on mount
- **Guest Cart:** Replaced single `cartTotal` with `cartSubtotal + nightSurchargeAmount` derived values
- **Guest Cart:** Added night surcharge amber line item in cart UI when `nightSurchargeAmount > 0`
- **New Route:** Created `/api/guest/categories/route.ts` returning active categories with `night_surcharge_pct` (public, no auth, graceful degradation)

### Task 3: Checkpoint (awaiting human verification)
Human verification required for Settings Categories tab and POS/guest-cart surcharge behavior.

## Deviations from Plan

None - plan executed exactly as written.

## Key Links Verified
- Settings page `handleSaveCategoryNightPct` → `updateCategory(id, { nightSurchargePct })` in api.ts
- POS `calculateTotals()` → `categories.find(c => c.id === item.categoryId)?.nightSurchargePct`
- Guest cart `nightSurchargeAmount` → `/api/guest/categories` → `night_surcharge_pct` field
- Night time env vars: `NEXT_PUBLIC_NIGHT_START_HOUR` / `NEXT_PUBLIC_NIGHT_END_HOUR` consistent across POS and guest cart

## Commits
- `1f3acbc` feat(05-03): add Categories tab to Settings with night surcharge % inputs
- `992c2bc` feat(05-03): update POS calculateTotals() to use category night surcharge % + add night surcharge to guest cart

## Self-Check: PASSED
- `apps/web_dashboard/app/api/guest/categories/route.ts` — FOUND
- `apps/web_dashboard/app/(authenticated)/admin/settings/page.tsx` — modified, nightSurchargePct appears 4 times
- `apps/web_dashboard/app/(authenticated)/pos/page.tsx` — modified, category % logic in calculateTotals
- `apps/web_dashboard/app/guest/cart/page.tsx` — modified, nightSurchargeAmount present
- Commits `1f3acbc` and `992c2bc` — FOUND in git log
