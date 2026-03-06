---
phase: 02-cigarette-night-price
verified: 2026-03-06T11:33:13Z
status: gaps_found
score: 7/8 must-haves verified
gaps:
  - truth: "At guest checkout, the same minimum is enforced — quantity cannot go below minOrderQty"
    status: partial
    reason: "handleAddToCart in guest/menu/page.tsx line 112 increments an existing cart item by plain `+= 1` without enforcing minOrderQty. The new-item path (else branch) correctly starts at minQty, and handleUpdateQuantity correctly floors decrements with Math.max. But the add-to-existing path does not apply Math.max, so a product that somehow enters the cart below minQty via other means can be incremented freely without correction."
    artifacts:
      - path: "apps/web_dashboard/app/guest/menu/page.tsx"
        issue: "Line 112: `currentCart[existingIndex].quantity += 1;` — missing Math.max(currentCart[existingIndex].quantity + 1, minQty)"
    missing:
      - "Change line 112 from `currentCart[existingIndex].quantity += 1;` to `currentCart[existingIndex].quantity = Math.max(currentCart[existingIndex].quantity + 1, minQty);`"
---

# Phase 2: Cigarette Minimum Quantity + Night Price Fix — Verification Report

**Phase Goal:** Add minimum order quantity enforcement for products at POS and guest checkout; fix night pricing to auto-activate on a re-check interval, support manual override, use configurable hours, and remove the hardcoded 20% blanket surcharge.
**Verified:** 2026-03-06T11:33:13Z
**Status:** gaps_found
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|---------|
| 1 | Products table has a min_order_qty integer column with default 1 | VERIFIED | `supabase/migrations/20260306000001_add_min_order_qty.sql` contains `ADD COLUMN IF NOT EXISTS min_order_qty integer NOT NULL DEFAULT 1` |
| 2 | getProducts() returns minOrderQty on every product; createProduct/updateProduct persist it | VERIFIED | `api.ts` line 90: `minOrderQty: p.min_order_qty \|\| 1`; create/update both FormData and plain-object branches handled (6 occurrences total) |
| 3 | Admin can set min_order_qty on a product in the ProductModal form | VERIFIED | `ProductModal.tsx` has `useState(product?.minOrderQty?.toString() \|\| '1')`, `formData.append('minOrderQty', ...)`, and a JSX number input |
| 4 | At POS, adding a product with minOrderQty > 1 always adds at least minOrderQty units with a toast | VERIFIED | `pos/page.tsx` lines 214-220: `const minQty = product.minOrderQty \|\| 1; if (effectiveQty < minQty) { showToast(...); effectiveQty = minQty; }` |
| 5 | At guest checkout, the minimum is enforced — quantity cannot go below minOrderQty | PARTIAL | New-item path and decrement path correct; the add-to-existing path (`existingIndex >= 0`) does plain `+= 1` without Math.max — see Gaps section |
| 6 | Night mode auto-activates within 60 seconds via setInterval re-check | VERIFIED | `pos/page.tsx` line 96: `const nightInterval = setInterval(checkNight, 60_000)` with `clearInterval(nightInterval)` in cleanup |
| 7 | Staff can manually toggle night mode via header button connected to cart store | VERIFIED | `POSHeader.tsx` reads `isNightTime`/`setNightTime` from `useCartStore`; badge is a `<button onClick={() => setNightTime(!isNightTime)}>` |
| 8 | Night surcharge applies ONLY per-product nightSurcharge_rs; 20% blanket surcharge removed; hours configurable via env vars | VERIFIED | No `0.20` in `pos/page.tsx` calculateTotals; `NEXT_PUBLIC_NIGHT_START_HOUR` and `NEXT_PUBLIC_NIGHT_END_HOUR` present in both `pos/page.tsx` and `.env.local` |

**Score:** 7/8 truths verified (Truth 5 is partial)

---

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `supabase/migrations/20260306000001_add_min_order_qty.sql` | DB migration adding min_order_qty column | VERIFIED | Exists; contains correct idempotent `ALTER TABLE` with `DEFAULT 1` |
| `apps/web_dashboard/app/lib/api.ts` | Product interface + getProducts/createProduct/updateProduct mapping | VERIFIED | 6 occurrences of `minOrderQty`/`min_order_qty`; interface has `minOrderQty?: number` |
| `apps/web_dashboard/app/(authenticated)/admin/menu-manager/components/ProductModal.tsx` | minOrderQty field in product form | VERIFIED | 3+ occurrences: useState, formData.append, JSX input at line 326 |
| `apps/web_dashboard/app/(authenticated)/pos/page.tsx` | Min-qty enforcement + interval re-check + configurable hours + no 20% blanket | VERIFIED | minQty enforcement in addItemToCartState; setInterval(checkNight, 60_000); NEXT_PUBLIC_NIGHT_START/END_HOUR; no 0.20 literal |
| `apps/web_dashboard/app/guest/menu/page.tsx` | Min-qty enforcement in handleAddToCart + handleUpdateQuantity | PARTIAL | New-item branch and handleUpdateQuantity correct; existing-item branch missing Math.max |
| `apps/web_dashboard/app/(authenticated)/pos/components/POSHeader.tsx` | Night toggle button + store-connected badge | VERIFIED | Uses useCartStore for both isNightTime and setNightTime; rendered as clickable button |
| `apps/web_dashboard/.env.local` | Night hour env vars | VERIFIED | Lines 20-21: NEXT_PUBLIC_NIGHT_START_HOUR=0, NEXT_PUBLIC_NIGHT_END_HOUR=6 |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| migration .sql | products table | ALTER TABLE with DEFAULT 1 | VERIFIED | Pattern `min_order_qty.*DEFAULT 1` confirmed |
| api.ts getProducts() | Product.minOrderQty | `p.min_order_qty \|\| 1` in map callback | VERIFIED | Line 90 confirmed |
| ProductModal.tsx handleSubmit | createProduct/updateProduct via FormData | `formData.append('minOrderQty', ...)` | VERIFIED | Line 83 confirmed |
| pos/page.tsx addItemToCartState | addItem with enforced quantity | `Math.max(effectiveQty, minQty)` pattern | VERIFIED | Lines 214-220 confirmed |
| guest/menu/page.tsx handleAddToCart (new item) | cart push with minQty | `quantity: minQty` in else branch | VERIFIED | Line 119 confirmed |
| guest/menu/page.tsx handleAddToCart (existing item) | increment with minQty floor | `Math.max(qty + 1, minQty)` | NOT WIRED | Line 112 uses plain `+= 1` — minQty not applied |
| pos/page.tsx useEffect | setNightTime store action | `setInterval(checkNight, 60_000)` | VERIFIED | Lines 96, 125 confirmed |
| POSHeader.tsx NightPricingBadge | useCartStore isNightTime | `useCartStore((s) => s.isNightTime)` | VERIFIED | Line 8 confirmed |
| pos/page.tsx calculateTotals | item.nightSurcharge only | no 0.20 blanket multiplier | VERIFIED | grep for `0.20` returns no results |

---

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|---------|
| MIN-QTY-01 | 02-01-PLAN.md | DB column + API mapping for min_order_qty | SATISFIED | Migration file + 6 api.ts occurrences verified |
| MIN-QTY-02 | 02-02-PLAN.md | Admin ProductModal field for min_order_qty | SATISFIED | ProductModal.tsx has useState, formData.append, JSX input |
| MIN-QTY-03 | 02-02-PLAN.md | Enforcement at POS and guest checkout | PARTIALLY SATISFIED | POS fully enforced; guest new-item and decrement paths correct; guest add-to-existing path missing Math.max |
| NIGHT-01 | 02-03-PLAN.md | Auto-activate night mode via interval re-check | SATISFIED | setInterval(checkNight, 60_000) with clearInterval in cleanup |
| NIGHT-02 | 02-03-PLAN.md | Manual override toggle in POS header | SATISFIED | NightPricingBadge is clickable button calling setNightTime(!isNightTime) |
| NIGHT-03 | 02-03-PLAN.md | Remove 20% blanket non-cigarette surcharge | SATISFIED | No 0.20 literal in calculateTotals; only nightSurcharge field used |
| NIGHT-04 | 02-03-PLAN.md | Configurable night hours via env vars | SATISFIED | NEXT_PUBLIC_NIGHT_START_HOUR and NIGHT_END_HOUR in pos/page.tsx and .env.local |
| NIGHT-05 | 02-03-PLAN.md | Store-connected badge (not disconnected local state) | SATISFIED | POSHeader reads from useCartStore — no useState(false) present |

---

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `apps/web_dashboard/app/guest/menu/page.tsx` | 112 | `currentCart[existingIndex].quantity += 1` without minQty floor | Warning | Guest can see cart quantity increment past minimum without correction if item was somehow added below minimum via concurrent state |

No blocker anti-patterns (TODO/FIXME/placeholders, stub returns) found in any of the 7 artifacts.

---

### Human Verification Required

#### 1. POS Night Mode Live Transition

**Test:** Open the POS page before configured night hours. Wait until the clock crosses NEXT_PUBLIC_NIGHT_START_HOUR. Observe header badge.
**Expected:** Within 60 seconds, the badge changes from "Night Off" to "Night Rate" with purple pulse animation, without a page reload.
**Why human:** Cannot be verified programmatically — requires real-time clock interaction.

#### 2. Guest Cart Minimum Quantity UX

**Test:** Navigate to guest menu. Add a product with minOrderQty=5 (set via admin). Observe the initial cart quantity. Try to decrement below 5.
**Expected:** Item starts at 5. Decrement stops at 5 (not removable until decremented to 0 which removes item).
**Why human:** Real user interaction flow; verifying UI state across multiple interactions.

#### 3. POS Toast on Minimum Enforcement

**Test:** At POS, add a product with minOrderQty=3 by tapping it once (quantity=1).
**Expected:** Cart shows quantity 3, and an info toast appears: "Minimum order for [product] is 3 units".
**Why human:** Toast display is a visual/timing behavior requiring live observation.

---

## Gaps Summary

One partial gap in MIN-QTY-03 (guest checkout minimum enforcement):

The `handleAddToCart` function in `apps/web_dashboard/app/guest/menu/page.tsx` has three paths: (a) new item pushed to cart — correctly sets `quantity: minQty`, (b) existing item decremented via `handleUpdateQuantity` — correctly floors with `Math.max(newQty, itemMinQty)`, and (c) existing item incremented via the `existingIndex >= 0` branch — uses plain `currentCart[existingIndex].quantity += 1` without applying `Math.max(..., minQty)`.

Path (c) being unguarded means: if a cart item's quantity is somehow below minQty (e.g., due to stale cart state or a future edge case), tapping "add" will increment it by 1 without correcting to minQty. Under normal flow this is unlikely to surface since path (a) always initialises at minQty. However, the plan explicitly specified `Math.max(currentCart[existingIndex].quantity + 1, minQty)` for this branch and the implementation deviates.

The fix is a single-line change: replace `currentCart[existingIndex].quantity += 1` with `currentCart[existingIndex].quantity = Math.max(currentCart[existingIndex].quantity + 1, minQty)` at line 112 of `apps/web_dashboard/app/guest/menu/page.tsx`.

---

_Verified: 2026-03-06T11:33:13Z_
_Verifier: Claude (gsd-verifier)_
