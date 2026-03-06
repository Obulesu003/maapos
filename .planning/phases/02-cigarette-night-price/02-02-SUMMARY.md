---
phase: 02-cigarette-night-price
plan: 02
subsystem: ui
tags: [react, typescript, next.js, pos, guest-checkout, forms]

# Dependency graph
requires:
  - phase: 02-01
    provides: "Product.minOrderQty field in TypeScript interface and DB; getProducts() maps min_order_qty column"
provides:
  - "ProductModal form field: Min Order Qty input with useState, formData.append, and JSX input"
  - "POS addItemToCartState: floors quantity to product.minOrderQty with info toast when floored"
  - "Guest handleAddToCart: new items start at minQty (not always 1)"
  - "Guest handleUpdateQuantity: decrement cannot go below minOrderQty (item removed at 0 only)"
affects: []

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Math.max(qty, minQty) pattern for floor enforcement in cart state handlers"
    - "Lazy IIFE to look up product in handleUpdateQuantity without adding state"

key-files:
  created: []
  modified:
    - apps/web_dashboard/app/(authenticated)/admin/menu-manager/components/ProductModal.tsx
    - apps/web_dashboard/app/(authenticated)/pos/page.tsx
    - apps/web_dashboard/app/guest/menu/page.tsx

key-decisions:
  - "Min Order Qty field placed inside the Loose Item Settings section in ProductModal — co-located with pricePerPiece and piecesPerPack since all three are primarily cigarette-related"
  - "POS uses effectiveQty local variable instead of mutating the parameter to avoid confusion"
  - "Guest handleUpdateQuantity uses an inline IIFE to find the product's minOrderQty without adding extra state variables"
  - "When decrement hits 0 in guest cart, item is removed regardless of minQty (per plan spec)"

patterns-established:
  - "product.minOrderQty || 1 as the safe default expression everywhere — avoids null/undefined issues"
  - "showToast('info', ...) for user feedback when enforcing invisible constraints at POS"

requirements-completed: [MIN-QTY-02, MIN-QTY-03]

# Metrics
duration: 5min
completed: 2026-03-06
---

# Phase 2 Plan 02: ProductModal UI Field + POS and Guest Checkout Enforcement Summary

**minOrderQty field added to admin ProductModal (Loose Settings section) and quantity floor enforced at POS addItemToCartState (with toast) and guest handleAddToCart/handleUpdateQuantity**

## Performance

- **Duration:** ~5 min (changes already present in working tree from prior session)
- **Started:** 2026-03-06T11:30:00Z
- **Completed:** 2026-03-06T11:30:04Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments
- ProductModal now has a "Min Order Qty" number input (min=1, step=1) inside the Loose Item Settings section, pre-filled from `product?.minOrderQty` and submitted via `formData.append('minOrderQty', minOrderQty || '1')`
- POS `addItemToCartState` enforces `const minQty = product.minOrderQty || 1` before calling `addItem`, showing an info toast when quantity is floored
- Guest `handleAddToCart` starts new cart items at `minQty` instead of always 1
- Guest `handleUpdateQuantity` floors decremented quantity to `itemMinQty` — items are only removed when delta brings qty to 0 or below

## Task Commits

Both tasks were included in a prior session commit that bundled multiple related changes:

1. **Task 1: Add minOrderQty field to ProductModal** - `2b58519` (feat)
2. **Task 2: Enforce min-qty at POS addItemToCartState + guest handleAddToCart** - `2b58519` (feat)

**Plan metadata:** (docs commit created below)

## Files Created/Modified
- `apps/web_dashboard/app/(authenticated)/admin/menu-manager/components/ProductModal.tsx` - Added useState for minOrderQty, formData.append, and JSX number input in Loose Item Settings
- `apps/web_dashboard/app/(authenticated)/pos/page.tsx` - Enforce minQty in addItemToCartState with info toast when floored
- `apps/web_dashboard/app/guest/menu/page.tsx` - handleAddToCart uses minQty as starting quantity; handleUpdateQuantity floors at itemMinQty

## Decisions Made
- Min Order Qty field co-located with pricePerPiece and piecesPerPack in the Loose Item Settings panel — all three fields serve cigarette pack/piece scenarios
- Used `effectiveQty` local variable in POS (not mutating `quantity` parameter) for code clarity
- Guest decrement-to-zero still removes the item — plan spec says "item is removed at 0 only if user decrements below minQty via delta -1 when qty equals minQty"
- IIFE used in `handleUpdateQuantity` to look up `prod?.minOrderQty` without adding extra component state

## Deviations from Plan

None — all three changes were already present in the codebase from a prior session. Verified by grep that every specified pattern is present (useState, formData.append, JSX input in ProductModal; minQty + showToast in POS; minQty + itemMinQty + Math.max in guest).

## Issues Encountered
None — changes pre-existed in the working tree committed as part of `2b58519`.

## User Setup Required
None — no external service configuration required.

## Next Phase Readiness
- Full minOrderQty feature is complete: DB column (02-01), API mapping (02-01), admin UI field (02-02), POS enforcement (02-02), guest enforcement (02-02)
- Plan 02-03 (night pricing fixes) is already committed as well (`e854bc1`)

## Self-Check: PASSED

- FOUND: ProductModal.tsx (3 minOrderQty occurrences)
- FOUND: pos/page.tsx (4 minQty/minOrderQty occurrences)
- FOUND: guest/menu/page.tsx (4 minQty/minOrderQty/itemMinQty occurrences)
- FOUND: 02-02-SUMMARY.md
- FOUND: 2b58519 (task implementation commit)
- FOUND: 44a773f (docs commit)

---
*Phase: 02-cigarette-night-price*
*Completed: 2026-03-06*
