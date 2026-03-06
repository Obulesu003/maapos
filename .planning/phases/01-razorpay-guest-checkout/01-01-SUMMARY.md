---
phase: 01-razorpay-guest-checkout
plan: 01
subsystem: ui
tags: [react, next.js, typescript, razorpay, guest-checkout, localStorage]

requires: []
provides:
  - "Recommended carousel component with correct two-arg onAdd(product, variant) signature"
  - "GuestMenuGrid with 'use client' directive for React hooks"
  - "Guest menu page with single merged useEffect (no cart/product race condition)"
  - "Payment settings API returning razorpay_enabled boolean and razorpay_key_id string in all response paths"
affects:
  - 01-02-razorpay-api-routes
  - 01-03-razorpay-hook-cart

tech-stack:
  added: []
  patterns:
    - "Single useEffect per component mount: cart read synchronously (localStorage), then async network fetch"
    - "Public settings API uses env var NEXT_PUBLIC_RAZORPAY_KEY_ID — key is safe for client, secret never exposed"

key-files:
  created: []
  modified:
    - apps/web_dashboard/app/guest/menu/page.tsx
    - apps/web_dashboard/app/guest/menu/components/Recommended.tsx
    - apps/web_dashboard/app/guest/menu/components/GuestMenuGrid.tsx
    - apps/web_dashboard/app/api/settings/payment/route.ts

key-decisions:
  - "Merge two useEffects into one: read localStorage cart synchronously before initiating async loadData() — prevents cart count from flickering to 0 on first render"
  - "Cart useState moved before useEffect to avoid hoisting issue with setCart reference"
  - "razorpay_enabled derived as !!NEXT_PUBLIC_RAZORPAY_KEY_ID — avoids exposing secret key"

patterns-established:
  - "Sync-then-async pattern: synchronous localStorage reads happen at top of useEffect before any async work"

requirements-completed: [GUEST-01, GUEST-02]

duration: 15min
completed: 2026-03-06
---

# Phase 1 Plan 01: Fix Menu Component Bugs + Update Payment Settings API

**Guest menu page bugs resolved: merged dual useEffects to eliminate cart race condition; Recommended and GuestMenuGrid fixes confirmed already applied; payment settings API extended with razorpay_enabled and razorpay_key_id in all response paths**

## Performance

- **Duration:** ~15 min
- **Started:** 2026-03-06T09:52:00Z
- **Completed:** 2026-03-06T10:07:50Z
- **Tasks:** 2
- **Files modified:** 1 (menu/page.tsx — others were already correct)

## Accomplishments
- Eliminated race condition where cart count appeared as 0 on menu page initial render by merging duplicate useEffects
- Moved `cart` useState declaration before useEffect to ensure `setCart` is in scope when the effect closure executes
- Confirmed Recommended.tsx already uses correct two-argument `onAdd(product, 'pack')` signature
- Confirmed GuestMenuGrid.tsx already has `'use client'` as first line
- Confirmed payment settings API already returns `razorpay_enabled` and `razorpay_key_id` in all three response code paths

## Task Commits

Each task was committed atomically:

1. **Task 1: Fix Recommended component signature and GuestMenuGrid missing directive** - pre-existing (already in repo, no commit needed)
2. **Task 2: Merge duplicate cart useEffects in menu/page.tsx and extend settings API** - `fefebba` (fix)

**Plan metadata:** (docs commit — created after this summary)

## Files Created/Modified
- `apps/web_dashboard/app/guest/menu/page.tsx` - Merged two useEffects into one; cart state moved before effect; synchronous localStorage read before async data fetch

## Decisions Made
- Cart state declaration moved to top of function body (before useEffect) so `setCart`/`setCartCount` are in scope inside the effect closure — necessary for correctness after the merge
- No changes needed to Recommended.tsx or GuestMenuGrid.tsx (fixes were already applied in a prior commit)
- No changes needed to settings/payment/route.ts (razorpay fields were already present in all code paths)

## Deviations from Plan

### Pre-existing Fixes (not deviations per se)

The plan described fixes for Recommended.tsx (onAdd signature) and GuestMenuGrid.tsx ('use client') as needed work, but inspection showed both files already had the correct implementation committed prior to this plan execution. Similarly, the settings/payment/route.ts already returned `razorpay_enabled` and `razorpay_key_id`. These were likely fixed in the `d9f283e` guest-checkout commit.

Only the menu/page.tsx dual-useEffect bug remained unfixed and was addressed in this plan.

### Auto-fixed Issues

**1. [Rule 1 - Bug] Moved cart useState before useEffect after merge**
- **Found during:** Task 2 (merging useEffects)
- **Issue:** After merging the two useEffects, the merged effect calls `setCart` which is declared in `const [cart, setCart] = useState` that was originally positioned AFTER the useEffect in the file. This would cause a reference error.
- **Fix:** Moved `const [cart, setCart] = useState<any[]>([])` to be declared before the useEffect block
- **Files modified:** apps/web_dashboard/app/guest/menu/page.tsx
- **Verification:** TypeScript check passes with no errors for this file
- **Committed in:** fefebba (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (Rule 1 - bug found during merge)
**Impact on plan:** Auto-fix necessary for correctness. No scope creep.

## Issues Encountered
None beyond the auto-fixed hoisting issue above.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Guest menu page loads correctly with cart state initialized before products
- Payment settings API is ready to serve `razorpay_enabled` and `razorpay_key_id` to the cart page
- Plan 01-02 can now create guest-safe Razorpay API routes (create-order + verify) without conflicts

---
*Phase: 01-razorpay-guest-checkout*
*Completed: 2026-03-06*
