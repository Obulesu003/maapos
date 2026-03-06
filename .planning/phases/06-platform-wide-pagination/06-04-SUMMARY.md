---
phase: 06-platform-wide-pagination
plan: "04"
subsystem: frontend-pagination
tags: [pagination, customers, inventory, waste-log, crm]
one-liner: "Server-side paginated customer lists (admin+crm) and client-sliced stock tab + server-paginated waste log in inventory"
dependency-graph:
  requires:
    - 06-01  # Pagination component
    - 06-02  # getCustomersPaged, getWastageLogPaged in api.ts
  provides:
    - Paginated customer list views (admin/customers, crm)
    - Paginated inventory stock tab (client-side slice)
    - Paginated inventory waste log tab (server-side)
  affects:
    - app/(authenticated)/admin/customers/page.tsx
    - app/(authenticated)/crm/page.tsx
    - app/(authenticated)/inventory/page.tsx
tech-stack:
  added: []
  patterns:
    - "Dual-fetch pattern: getCustomers() for metrics cards + getCustomersPaged() for list"
    - "useCallback with page/query deps triggers re-fetch on page change"
    - "useEffect resets page to 1 on filter/search change"
    - "filteredItems client-slice for stock tab (items already in memory)"
    - "dateFilter enum converted to ISO startDate/endDate for getWastageLogPaged"
    - "Separate getWastageLog() retained for thisWeekCount all-time metric"
key-files:
  modified:
    - apps/web_dashboard/app/(authenticated)/admin/customers/page.tsx
    - apps/web_dashboard/app/(authenticated)/crm/page.tsx
    - apps/web_dashboard/app/(authenticated)/inventory/page.tsx
decisions:
  - "Keep getCustomers() alongside getCustomersPaged() in both customer pages — metrics cards (admin) and summary stats (crm) require all-customer aggregates"
  - "Inventory stock tab uses client-side slice (items already fetched) rather than server pagination — avoids extra API call for already-loaded data"
  - "WasteTab dateFilter ('today'/'week'/'month'/'all') converted to ISO date range strings for server-side filtering in getWastageLogPaged"
  - "thisWeekCount metric in WasteTab retains non-paginated getWastageLog() call — this cross-page metric would be incorrect from a single page of results"
  - "Reason filter in WasteTab stays client-side — getWastageLogPaged has no reason parameter in its API signature"
metrics:
  duration: "5m 15s"
  completed: "2026-03-06T20:43:55Z"
  tasks-completed: 2
  files-modified: 3
---

# Phase 06 Plan 04: Customers + Inventory Pagination Summary

Server-side paginated customer lists in admin/customers and crm pages using `getCustomersPaged`, plus client-sliced inventory stock tab and server-paginated waste log using `getWastageLogPaged`. The hardcoded 100-customer ceiling is removed from both customer views.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Paginate admin/customers and crm pages | b577900 | admin/customers/page.tsx, crm/page.tsx |
| 2 | Inventory stock tab + WasteTab pagination | 017b353 | inventory/page.tsx |

## What Was Built

### Task 1 — Customer Pages (admin + CRM)

Both `admin/customers/page.tsx` and `crm/page.tsx` now:
- Use `getCustomersPaged({ query, page, pageSize: 30 })` for the list view
- Keep a separate `getCustomers()` call to populate metrics/summary cards from the full dataset
- Reset to page 1 via `useEffect` when `searchQuery` changes
- Use `useCallback` with `[searchQuery, custPage]` deps so page changes trigger re-fetch
- Render `<Pagination>` after the table

Admin customers page: metrics cards (Total Revenue, AOV, Retention Rate, Churn Risk, Top Spenders) continue using `calculateCustomerMetrics(allCustomers)` from the full unfiltered list.

CRM page: summary cards (Total Customers, Avg Spend, Points Issued, Gold Members) continue using `allCustomers`. Tier filter remains client-side against the current page's 30 items.

### Task 2 — Inventory Page

**Stock Tab (client-side slice):**
- Added `STOCK_PAGE_SIZE = 30`, `stockPage` state, `pagedStockItems` slice of `filteredItems`
- `useEffect` resets `stockPage` to 1 when `searchQuery`, `filter`, or `categoryFilter` changes
- Table renders `pagedStockItems.map(...)` instead of `filteredItems.map(...)`
- `<Pagination>` rendered after the stock table

**WasteTab (server-side pagination):**
- Replaced `entries: any[]` state with `wasteData: Page<WastageLog> | null`
- Added `wastePage` state; `useCallback` `loadWasteLog` depends on `startDate`, `endDate`, `wastePage`
- `dateFilter` toggle converted to ISO date strings: `'today'` → same day, `'week'` → 7 days ago to today, `'month'` → first of month to today, `'all'` → no date params
- Reason filter remains client-side (API has no reason param)
- Summary cards compute from `displayedEntries` (current page, already server-filtered by date)
- `thisWeekCount` uses a separate `getWastageLog()` fetch to `allEntries` to preserve accuracy across pages
- Date filter change resets `wastePage` to 1
- `<Pagination>` rendered after the waste table

## Deviations from Plan

### Auto-fixed Issues

None — plan executed exactly as written, with one addition:

**[Rule 2 - Missing functionality] Retained getWastageLog() for thisWeekCount metric**
- **Found during:** Task 2
- **Issue:** `thisWeekCount` is a cross-period count (last 7 days regardless of `dateFilter`). If computed from `wasteData.items` (one page of date-filtered results), it would be wrong — e.g., when filter is 'month', page 1 only has 30 entries; week count could be cut off.
- **Fix:** Kept a separate `useEffect(() => { api.getWastageLog().then(setAllEntries) }, [])` call for this metric only. The list render uses paginated data exclusively.
- **Files modified:** `inventory/page.tsx`

## Verification

- `npx tsc --noEmit` produces zero errors in admin/customers, crm, and inventory files
- `admin/customers/page.tsx` contains `getCustomersPaged` (line 5, line 32)
- `crm/page.tsx` contains `getCustomersPaged` (line 5, line 32)
- `inventory/page.tsx` contains `pagedStockItems` (line 102, line 409) and `getWastageLogPaged` (line 2632)
- Pre-existing TypeScript errors in `settings/page.tsx`, `wastage/page.tsx`, and `kds-manage/page.tsx` are out of scope and not introduced by these changes

## Self-Check: PASSED
