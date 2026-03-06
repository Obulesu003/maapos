# MaaPOS Roadmap

## Phase 1: Razorpay Guest Checkout Integration + Bug Fixes

**Goal:** Integrate Razorpay payment modal into the guest checkout flow and fix all identified bugs in the guest menu/cart pages.

**Requirements:** GUEST-01, GUEST-02, GUEST-03, GUEST-04, GUEST-05

**Plans:** 3 plans

Plans:
- [x] 01-01-PLAN.md — Fix menu component bugs + update payment settings API
- [x] 01-02-PLAN.md — Create guest-safe Razorpay API routes (create-order + verify)
- [x] 01-03-PLAN.md — Razorpay hook + full cart page rewrite with Razorpay integration

## Phase 2: Cigarette Minimum Quantity + Night Price Fix

**Goal:** Add minimum order quantity enforcement for products at POS and guest checkout; fix night pricing to auto-activate on a re-check interval, support manual override, use configurable hours, and remove the hardcoded 20% blanket surcharge.

**Requirements:** MIN-QTY-01, MIN-QTY-02, MIN-QTY-03, NIGHT-01, NIGHT-02, NIGHT-03, NIGHT-04, NIGHT-05

**Plans:** 3 plans

Plans:
- [x] 02-01-PLAN.md — DB migration + api.ts mapping for min_order_qty field
- [x] 02-02-PLAN.md — ProductModal UI field + POS and guest checkout enforcement
- [x] 02-03-PLAN.md — Night pricing fixes: interval re-check, manual toggle, remove 20% surcharge, configurable hours, store-connected badge

## Phase 3: Multi-Number WhatsApp Notification System

**Goal:** Replace the single `NEXT_PUBLIC_RESTAURANT_WHATSAPP` env-var with a DB-managed list of notification contacts. Admins CRUD contacts in Settings → Integrations. Guest orders open WhatsApp sequentially for all active contacts with an 800ms stagger.

**Requirements:** NOTIFY-01, NOTIFY-02, NOTIFY-03, NOTIFY-04, NOTIFY-05

**Plans:** 3 plans

Plans:
- [ ] 03-01-PLAN.md — DB migration (notification_contacts + RLS) + public API route GET /api/settings/notification-contacts
- [ ] 03-02-PLAN.md — Admin UI: WhatsApp Notifications CRUD section in Settings → Integrations
- [ ] 03-03-PLAN.md — Cart page: fetch contacts list, loop openWhatsApp with 800ms stagger, env-var fallback

## Phase 4: Inventory Waste Management

**Goal:** Let staff log wasted or unusable inventory items (expired, damaged, spilled, etc.) directly from the inventory page. Each waste entry auto-deducts from stock, records the reason, and appears in a dedicated Waste tab with date filtering and summary cards (total waste value, top wasted items, this week).

**Requirements:** WASTE-01, WASTE-02, WASTE-03, WASTE-04

**Plans:** 2/2 plans executed

Plans:
- [ ] 04-01-PLAN.md — Fix logWastage outlet_id bug + Log Waste button + WasteLogModal UI in inventory page
- [x] 04-02-PLAN.md — Waste tab: history list with date/reason filters, summary cards (total value, top items, this week)

## Phase 5: Guest Cart Fixes + Category Night Price + Min/Max Qty Management

**Goal:** Fix guest cart so items can be removed and quantity adjusted without refresh bugs. Add a category-level night-pricing management system where admins configure a surcharge % per category (applied only during night hours). Add separate min/max order quantity limits for guest menu vs POS per product/category.

**Requirements:** CART-01, CART-02, CART-03, NIGHT-CAT-01, NIGHT-CAT-02, NIGHT-CAT-03, QTY-01, QTY-02, QTY-03

**Plans:** 4 plans

Plans:
- [x] 05-01-PLAN.md — Guest cart page interactive controls (remove + qty +/-)
- [x] 05-02-PLAN.md — DB migration + api.ts interfaces for category night_surcharge_pct and product/category qty limits
- [x] 05-03-PLAN.md — Settings Categories tab (night surcharge % UI) + POS/guest cart night surcharge calculation
- [ ] 05-04-PLAN.md — ProductModal qty fields + Settings category default qty fields + guest/POS enforcement

## Phase 6: Platform-Wide Pagination

**Goal:** Replace infinite-scroll / full-list rendering across every admin and POS page with paginated views showing 30–50 results per page. Affected pages: Inventory, Orders history, Menu Manager products list, Customers, Waste Log, and any other long-list pages across the platform.

**Requirements:** PAGINATION-01, PAGINATION-02, PAGINATION-03, PAGINATION-04, PAGINATION-05

**Plans:** 2/4 plans executed

Plans:
- [ ] 06-01-PLAN.md — Extract shared Pagination component from audit-logs pattern
- [ ] 06-02-PLAN.md — Add getOrdersPaged, getCustomersPaged, getWastageLogPaged to api.ts
- [ ] 06-03-PLAN.md — Paginate Orders History (server-side) + Menu Manager (client-slice)
- [ ] 06-04-PLAN.md — Paginate Customers/CRM (server-side) + Inventory stock tab (client-slice) + WasteTab (server-side)
