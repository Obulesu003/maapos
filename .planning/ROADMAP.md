# MaaPOS Roadmap

## Phase 1: Razorpay Guest Checkout Integration + Bug Fixes

**Goal:** Integrate Razorpay payment modal into the guest checkout flow and fix all identified bugs in the guest menu/cart pages.

**Requirements:** GUEST-01, GUEST-02, GUEST-03, GUEST-04, GUEST-05

**Plans:** 3 plans

Plans:
- [ ] 01-01-PLAN.md — Fix menu component bugs + update payment settings API
- [ ] 01-02-PLAN.md — Create guest-safe Razorpay API routes (create-order + verify)
- [ ] 01-03-PLAN.md — Razorpay hook + full cart page rewrite with Razorpay integration

## Phase 2: Cigarette Minimum Quantity + Night Price Fix

**Goal:** Add minimum order quantity enforcement for products at POS and guest checkout; fix night pricing to auto-activate on a re-check interval, support manual override, use configurable hours, and remove the hardcoded 20% blanket surcharge.

**Requirements:** MIN-QTY-01, MIN-QTY-02, MIN-QTY-03, NIGHT-01, NIGHT-02, NIGHT-03, NIGHT-04, NIGHT-05

**Plans:** 3 plans

Plans:
- [ ] 02-01-PLAN.md — DB migration + api.ts mapping for min_order_qty field
- [ ] 02-02-PLAN.md — ProductModal UI field + POS and guest checkout enforcement
- [ ] 02-03-PLAN.md — Night pricing fixes: interval re-check, manual toggle, remove 20% surcharge, configurable hours, store-connected badge
