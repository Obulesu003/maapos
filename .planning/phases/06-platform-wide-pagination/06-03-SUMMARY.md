---
phase: 06-platform-wide-pagination
plan: "03"
subsystem: frontend-pagination
tags: [pagination, orders, menu-manager, react-state]
dependency_graph:
  requires: [06-01, 06-02]
  provides: [paginated-orders-page, paginated-menu-manager]
  affects: [orders-history, menu-manager-products]
tech_stack:
  added: []
  patterns: [server-side-pagination, client-side-slice, page-reset-on-filter]
key_files:
  created: []
  modified:
    - apps/web_dashboard/app/(authenticated)/orders/page.tsx
    - apps/web_dashboard/app/(authenticated)/admin/menu-manager/page.tsx
decisions:
  - "Orders page retains client-side searchQuery filter on top of server-side status+page fetch (search not a server param)"
  - "Menu Manager uses client-side slice — all products fetched once, filteredProducts sliced per page"
  - "Filter changes in both pages reset page to 1 via separate useEffect watching filter state"
metrics:
  duration: ~10min
  completed: 2026-03-06T20:41:18Z
  tasks_completed: 2
  files_modified: 2
requirements:
  - PAGINATION-02
  - PAGINATION-03
---

# Phase 06 Plan 03: Wire Orders and Menu Manager Pagination — Summary

Orders and Menu Manager pages now show 30 items per page using `getOrdersPaged` (server-side) and client-side slice respectively, with full `<Pagination>` navigation controls.

## Tasks Completed

| # | Task | Commit | Files |
|---|------|--------|-------|
| 1 | Add server-side pagination to Orders History page | 66e1ddd | `orders/page.tsx` |
| 2 | Add client-side slice pagination to Menu Manager | 66e1ddd | `admin/menu-manager/page.tsx` |

## What Was Built

### Task 1: Orders History — Server-Side Pagination

- Replaced `getOrders()` call with `getOrdersPaged({ status, page, pageSize: 30 })`
- Changed state from `Order[]` to `Page<Order> | null` (`ordersPage`)
- Added `PAGE_SIZE = 30` constant and `page` state variable
- Status filter (`filterStatus`) passed server-side; search query remains client-side on `ordersPage.items`
- `useCallback` wraps `loadOrders` with `filterStatus` and `page` as dependencies
- Separate `useEffect` resets `page` to 1 when `filterStatus` or `searchQuery` changes
- `<Pagination>` rendered below the grid, wrapped in conditional `ordersPage.totalPages > 1`
- Header shows `ordersPage.total` (server count) instead of local array length

### Task 2: Menu Manager — Client-Side Slice Pagination

- Added `PAGE_SIZE = 30` constant and `productPage` state variable
- `filteredProducts` computed as before (search + category filter on full `products` array)
- Added `totalProductPages = Math.ceil(filteredProducts.length / PAGE_SIZE)`
- Added `pagedProducts = filteredProducts.slice(...)` — table maps over `pagedProducts`
- `useEffect` resets `productPage` to 1 when `searchQuery` or `selectedCategory` changes
- `<Pagination>` renders unconditionally after the table — component returns null when `totalPages <= 1`

## Deviations from Plan

None — plan executed exactly as written.

## Self-Check

- [x] `apps/web_dashboard/app/(authenticated)/orders/page.tsx` — modified, uses `getOrdersPaged`, renders `<Pagination>`
- [x] `apps/web_dashboard/app/(authenticated)/admin/menu-manager/page.tsx` — modified, uses `pagedProducts`, renders `<Pagination>`
- [x] Commit `66e1ddd` exists
- [x] `npx tsc --noEmit` — zero new errors in modified files (pre-existing errors in unrelated files only)

## Self-Check: PASSED
