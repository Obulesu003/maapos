---
phase: 05-guest-cart-night-price-qty
plan: "01"
subsystem: ui
tags: [react, localStorage, lucide-react, next.js, guest-checkout]

# Dependency graph
requires: []
provides:
  - Interactive cart item rows with +/- quantity steppers and trash remove button
  - updateCart() function that writes all mutations back to localStorage
  - handleUpdateQuantity() and handleRemove() with empty-cart router.back() redirect
affects:
  - 05-02-night-price
  - 05-03
  - 05-04

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Derived cart total via cart.reduce() (not useState) stays reactive to qty changes"
    - "Every cart mutation goes through updateCart() which writes localStorage atomically"
    - "Empty cart after user action triggers router.back() — not a client-side navigate"

key-files:
  created: []
  modified:
    - apps/web_dashboard/app/guest/cart/page.tsx

key-decisions:
  - "Route cart mutations through single updateCart() to keep setCart + localStorage.setItem co-located"
  - "Use router.back() not router.push('/guest/menu') when cart empties — preserves correct history stack"
  - "Pre-existing TS2322 errors in submitOrder/handleSendToWhatsApp (paymentMethod type mismatch) deferred — out-of-scope for this plan"

patterns-established:
  - "Qty stepper pattern: Minus button / qty display span / Plus button inside bg-slate-800 rounded-lg pill"
  - "Trash remove button: rose-400 color, top-right of item card"

requirements-completed:
  - CART-01
  - CART-02
  - CART-03

# Metrics
duration: 12min
completed: 2026-03-06
---

# Phase 5 Plan 01: Guest Cart Interactive Controls Summary

**Interactive qty +/- steppers and item removal on guest cart page with localStorage sync on every mutation**

## Performance

- **Duration:** 12 min
- **Started:** 2026-03-06T11:59:35Z
- **Completed:** 2026-03-06T12:11:00Z
- **Tasks:** 1
- **Files modified:** 1

## Accomplishments

- Guest can now tap Minus/Plus to adjust item quantities directly from the cart page
- Guest can tap the Trash2 button to delete any item without going back to menu
- Every mutation writes to `localStorage.setItem('guest_cart', ...)` so menu page re-reads the correct state on return
- When all items are removed via cart controls, `router.back()` is called so guest returns to menu automatically
- Order submission still clears localStorage via `localStorage.removeItem('guest_cart')` — unchanged

## Task Commits

1. **Task 1: Add cart mutation functions and interactive item rows** - `d1b2322` (feat)

## Files Created/Modified

- `apps/web_dashboard/app/guest/cart/page.tsx` - Added `updateCart`, `handleUpdateQuantity`, `handleRemove` functions and replaced static item map with interactive rows using Minus/Plus/Trash2 from lucide-react

## Decisions Made

- Routed all cart mutations through a single `updateCart(newCart)` function that calls both `setCart` and `localStorage.setItem` atomically — prevents any mutation from forgetting the localStorage write.
- Used `router.back()` rather than `router.push('/guest/menu')` when cart empties — this preserves the natural browser history stack (user may have navigated to cart from a specific category or search state).

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

Pre-existing TypeScript errors found in the original file (not introduced by this plan):
- `app/guest/cart/page.tsx` lines 171, 226: `TS2322: Type '"Cash" | "Online (Razorpay)"' is not assignable to type '"Cash" | "Online (Paytm)"'`
- These exist in `submitOrder` and `handleSendToWhatsApp` functions which were not modified by this plan
- Logged to deferred-items: the `paymentMethod` field in `OrderDetails` type likely still references "Paytm" but the runtime value is "Razorpay"
- Out of scope for this plan; should be fixed in a follow-up

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Cart interactive controls complete; 05-02 (night surcharge) and 05-03 (qty limits) can now be built on top
- The `updateCart()` pattern is available as a reference for any future cart-state mutations

---
*Phase: 05-guest-cart-night-price-qty*
*Completed: 2026-03-06*
