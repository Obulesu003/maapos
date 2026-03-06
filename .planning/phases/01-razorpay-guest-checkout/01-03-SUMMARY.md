---
phase: 01-razorpay-guest-checkout
plan: 03
subsystem: ui-payments
tags: [react, next.js, typescript, razorpay, guest-checkout, hooks]

dependency_graph:
  requires:
    - 01-01 (payment settings API with razorpay_enabled)
    - 01-02 (guest create-order and verify API routes)
  provides:
    - "useRazorpay hook: loads checkout.js, exposes openRazorpay(options) with outletId, isOpening state"
    - "cart/page.tsx: full guest checkout with Cash/Razorpay selector and all bug fixes"
  affects:
    - apps/web_dashboard/app/guest/cart/page.tsx
    - apps/web_dashboard/app/guest/hooks/useRazorpay.ts

tech-stack:
  added: []
  patterns:
    - "Razorpay modal checkout: create-order -> openModal -> verify in handler -> create app order"
    - "Payment path split: Cash calls submitOrder directly; Razorpay delegates to openRazorpay with onSuccess/onFailure callbacks"
    - "Derived cartTotal: const not useState — reactive to cart changes without extra state"

key-files:
  created: []
  modified:
    - apps/web_dashboard/app/guest/hooks/useRazorpay.ts
    - apps/web_dashboard/app/guest/cart/page.tsx

key-decisions:
  - "outletId sourced from localStorage('guest_outlet_id') with 'default' fallback — BUG-3 fix"
  - "WhatsApp button hidden when restaurantWhatsapp is empty string — BUG-4 fix"
  - "paymentStatus='completed' only inside onSuccess callback after signature verification — BUG-5 fix"
  - "Razorpay option button shown when razorpayEnabled OR razorpayScriptLoaded (handles cold start)"
  - "isOpening state added to useRazorpay hook to disable submit button while modal is open"
  - "submitOrder() is a shared async function called by both Cash and Razorpay success paths"

requirements-completed: [GUEST-04, GUEST-05]

metrics:
  duration: "3min"
  started: 2026-03-06T10:11:01Z
  completed: 2026-03-06T10:14:05Z
  tasks_completed: 2
  files_created: 0
  files_modified: 2
---

# Phase 1 Plan 03: useRazorpay Hook and Cart Page Rewrite Summary

**Razorpay modal checkout integrated into guest cart: Cash/Razorpay selector, order created only after verified payment, all 6 bugs fixed (BUG-3 through BUG-9)**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-03-06T10:11:01Z
- **Completed:** 2026-03-06T10:14:05Z
- **Tasks:** 2
- **Files modified:** 2

## Task Commits

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Create useRazorpay hook | f54ddb7 | apps/web_dashboard/app/guest/hooks/useRazorpay.ts |
| 2 | Rewrite cart page with Razorpay integration | 124785e | apps/web_dashboard/app/guest/cart/page.tsx |

## What Was Built

### useRazorpay Hook (rewritten)

Updated `apps/web_dashboard/app/guest/hooks/useRazorpay.ts`:
- Added `outletId` to `OpenRazorpayOptions` interface — passed to create-order API
- Added `isOpening` state (returned from hook) — used to disable submit button while modal is visible
- `openRazorpay()` flow: POST create-order -> open Razorpay modal -> POST verify in handler -> call onSuccess/onFailure
- `isOpening` set to false on `modal.ondismiss` and `payment.failed` events
- Script loaded once per session (not removed on cleanup)

### Cart Page (full rewrite)

Rewrote `apps/web_dashboard/app/guest/cart/page.tsx` fixing all remaining bugs:

**BUG-3 (hardcoded outletId):** `outletId` state initialized to `'default'`, overridden from `localStorage.getItem('guest_outlet_id')` in useEffect.

**BUG-4 (hardcoded WhatsApp):** `restaurantWhatsapp` loaded from `/api/settings/payment` response field `whatsapp_number`. WhatsApp button only rendered when `restaurantWhatsapp` is truthy.

**BUG-5 (premature paymentStatus='completed'):** `submitOrder('completed', paymentId)` called only inside `onSuccess` callback — after HMAC signature verification on the server.

**BUG-7 (UPI navigates away):** `handlePayOnline` and `window.location.href` removed entirely. Replaced with Razorpay modal via `openRazorpay()`.

**BUG-8 (non-reactive cartTotal):** `cartTotal` is a `const` derived from cart state (`cart.reduce(...)`), not a `useState`. Updates automatically when cart changes.

**BUG-9 (address required):** `textarea` has no `required` attribute. Label and placeholder say "Table Number / Notes (Optional)".

**Payment flow:**
- Cash: `handleSubmit` calls `submitOrder('pending', undefined)` directly
- Razorpay: `handleSubmit` calls `openRazorpay({...})` with `onSuccess`/`onFailure`; order created only in `onSuccess`
- Error display: inline `div` with rose styling, not `alert()`
- Submit button disabled while `isLoading || isRazorpayLoading || isOpening`

## Deviations from Plan

### Pre-existing Implementation (handled as rewrite)

The hook file existed with a different interface (no `outletId`, no `isOpening`). The cart page existed with a partial implementation (Razorpay-only, no Cash path, uses `alert()`). Both files were rewritten to match the plan spec exactly.

No auto-fixes needed beyond the plan scope.

## Verification Results

1. TypeScript compiles without errors for both files
2. `grep "window.location.href" cart/page.tsx` — empty (BUG-7 fixed)
3. `grep "setCartTotal" cart/page.tsx` — empty (BUG-8 fixed)
4. `grep "useRazorpay" cart/page.tsx` — import and usage confirmed
5. `grep "paymentStatus.*completed" cart/page.tsx` — only in `submitOrder('completed',...)` call inside `onSuccess`
6. `grep "textarea.*required" cart/page.tsx` — empty (BUG-9 fixed)
7. `grep "outletId" cart/page.tsx` — uses `outletId` state variable (from localStorage)

## Self-Check: PASSED

- apps/web_dashboard/app/guest/hooks/useRazorpay.ts: EXISTS
- apps/web_dashboard/app/guest/cart/page.tsx: EXISTS
- commit f54ddb7: EXISTS (feat(01-03): create useRazorpay hook)
- commit 124785e: EXISTS (feat(01-03): rewrite cart page)

## Next Phase Readiness

- Guest checkout end-to-end flow is complete
- Guest can select Cash (creates order with paymentStatus='pending') or Razorpay (modal, verified, paymentStatus='completed')
- All BUG-3 through BUG-9 resolved
- Phase 01-razorpay-guest-checkout is complete with all 3 plans done
