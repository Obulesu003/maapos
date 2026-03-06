# Phase 6: Platform-Wide Pagination - Research

**Researched:** 2026-03-06T14:26:41Z
**Domain:** Next.js 14 App Router + Supabase client-side pagination
**Confidence:** HIGH

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| PAGINATION-01 | Replace full-list rendering on Inventory page with paginated view (30–50 per page) | Inventory uses `getStockItems()` via `api.ts` — Supabase `.range()` already proven in `api-audit.ts`; client-side slice also viable since items already fetched |
| PAGINATION-02 | Replace full-list rendering on Orders History page with paginated view | `getOrders()` fetches everything with no limit; needs server-side `.range()` + `count: 'exact'` |
| PAGINATION-03 | Replace full-list rendering on Menu Manager products list with paginated view | `getProducts()` fetches all non-archived products; client-side slice is fine given existing dedup logic |
| PAGINATION-04 | Replace full-list rendering on Customers page with paginated view | `getCustomers()` already has hardcoded `.limit(100)`; needs real server-side pagination |
| PAGINATION-05 | Replace full-list rendering on Waste Log tab with paginated view | `getWastageLog()` fetches all with no limit; needs server-side `.range()` or client-side slice with small page size |
</phase_requirements>

---

## Summary

The codebase already contains a complete, production-quality pagination reference implementation in `app/(authenticated)/audit-logs/page.tsx` backed by `app/lib/api-audit.ts`. That implementation uses Supabase `.range(from, to)` with `{ count: 'exact' }` for true server-side pagination, a typed `Page` result object, and a fully styled Prev/Page-numbers/Next control. Every targeted page in Phase 6 must replicate this exact pattern.

All five targeted pages follow the same anti-pattern: they call a fetch function in a `useEffect`, dump the full result into state, and filter/render client-side with no limit. The fix for each is identical in shape: (1) add `page` and `pageSize` parameters to the api function, (2) add `.range()` + `count: 'exact'` to the Supabase query, (3) thread `totalPages` back through state, and (4) render the same `Prev / page-numbers / Next` control already in audit-logs. No new library is needed.

The only design decision worth attention is **URL-state vs React-state** for the current page number. Given that all five pages are `'use client'` components, and filters (status, category, date) are already in React state on every page, keeping the page number in React state is the simpler, lower-risk approach — it is consistent with how the audit-logs reference already works.

**Primary recommendation:** Mirror the `api-audit.ts` + `audit-logs/page.tsx` pattern verbatim across all five targets. Page size = 30 items. React state (not URL params) for page number. Server-side `.range()` for every table except products (where client-side slice is acceptable due to the existing dedup pass).

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@supabase/supabase-js` | ^2.93.3 (already installed) | `.range(from, to)` server-side window + `{ count: 'exact' }` for total row count | Already used everywhere; `.range()` is the official Supabase paging API |
| `next` | 14.1.0 (already installed) | `'use client'` pages with React state | Already the project framework |
| `lucide-react` | ^0.300.0 (already installed) | `ChevronLeft`, `ChevronRight` icons for page controls | Already used in audit-logs pagination UI |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| React `useState` / `useCallback` | bundled with React 18 | Manage `page`, `totalPages`, `loading` | All five pages — no extra install |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| React state for page | URL query params (`useSearchParams`) | URL params make pages shareable/bookmarkable but add `Suspense` boundary requirement in Next.js 14 App Router and extra complexity; React state is simpler and consistent with current codebase |
| Server-side `.range()` | Client-side `.slice()` on fetched array | Client-side is safe only when row count is genuinely small (products: ~50–200 rows likely OK; orders/customers/waste: potentially thousands — server-side required) |
| Custom pagination component | Inline JSX (as in audit-logs) | Inline is already established in the codebase; extracting to a shared component is a clean-up worth doing **once** in this phase |

**Installation:** No new packages required.

---

## Architecture Patterns

### Recommended Project Structure

```
app/
├── components/
│   └── Pagination.tsx          # NEW: shared pagination control (extract from audit-logs)
├── lib/
│   ├── api-audit.ts            # REFERENCE: existing server-side paginated API
│   └── api.ts                  # MODIFY: add paginated variants for 4 functions
└── (authenticated)/
    ├── audit-logs/page.tsx     # REFERENCE: do not modify
    ├── inventory/page.tsx      # MODIFY: add pagination to stock tab + waste tab
    ├── orders/page.tsx         # MODIFY: server-side paginated orders
    ├── admin/
    │   ├── menu-manager/page.tsx    # MODIFY: client-side slice pagination on products
    │   └── customers/page.tsx       # MODIFY: server-side paginated customers
    └── crm/page.tsx            # MODIFY: server-side paginated customers (shares getCustomers)
```

### Pattern 1: Server-Side Paginated API Function

**What:** Add `page`/`pageSize` params to an existing `api.ts` function, return a typed `Page<T>` object.

**When to use:** Tables where total row count is unbounded (orders, customers, waste log).

```typescript
// Pattern established in app/lib/api-audit.ts — replicate for each target

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function getOrdersPaged(filters?: {
  status?: string;
  page?: number;
  pageSize?: number;
}): Promise<Page<Order>> {
  const page = filters?.page ?? 1;
  const pageSize = filters?.pageSize ?? 30;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let q = supabase
    .from('orders')
    .select('*, order_items(*)', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (filters?.status) q = q.eq('status', filters.status);

  const { data, error, count } = await q;
  if (error) throw error;

  const total = count ?? 0;
  return {
    items: (data ?? []).map(mapOrder),
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}
```

### Pattern 2: Shared Pagination Control Component

**What:** Extract the pagination JSX from audit-logs into a reusable `<Pagination>` component.

**When to use:** All five target pages.

```typescript
// app/components/Pagination.tsx
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, totalPages, total, onPageChange }: PaginationProps) {
  if (totalPages <= 1) return null;

  // Page-window calculation: show up to 5 buttons, centered on current page
  const windowStart = Math.max(1, Math.min(page - 2, totalPages - 4));
  const pageNumbers = Array.from(
    { length: Math.min(5, totalPages) },
    (_, i) => windowStart + i
  );

  return (
    <div className="flex items-center justify-between mt-6">
      <p className="text-sm text-slate-500">
        Page {page} of {totalPages} &middot; {total.toLocaleString()} total
      </p>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="p-2 rounded-lg border border-white/10 bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft size={18} />
        </button>
        {pageNumbers.map(n => (
          <button
            key={n}
            onClick={() => onPageChange(n)}
            className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
              n === page
                ? 'bg-indigo-600 text-white'
                : 'border border-white/10 bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'
            }`}
          >
            {n}
          </button>
        ))}
        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="p-2 rounded-lg border border-white/10 bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}
```

### Pattern 3: Page Component Integration

**What:** Thread paginated state into an existing page component.

**When to use:** Replacing `useState<T[]>` with `useState<Page<T> | null>` and wiring filter + page changes to refetch.

```typescript
// Inside any target page (e.g., orders/page.tsx)
const PAGE_SIZE = 30;

const [data, setData] = useState<Page<Order> | null>(null);
const [page, setPage] = useState(1);
const [filterStatus, setFilterStatus] = useState<string | null>(null);
const [loading, setLoading] = useState(true);

const load = useCallback(async () => {
  setLoading(true);
  try {
    const result = await getOrdersPaged({ status: filterStatus ?? undefined, page, pageSize: PAGE_SIZE });
    setData(result);
  } catch (e) {
    console.error(e);
  } finally {
    setLoading(false);
  }
}, [page, filterStatus]);

useEffect(() => { load(); }, [load]);

// When a filter changes, reset to page 1
function handleFilterChange(status: string | null) {
  setFilterStatus(status);
  setPage(1);          // <-- critical: always reset page on filter change
}
```

### Pattern 4: Client-Side Slice (Products Only)

**What:** For `getProducts()`, keep the existing full fetch (deduplicated, small set) and slice in the component.

**When to use:** Menu Manager only — product count is expected to be small (< 500) and the existing dedup pass runs on the full array.

```typescript
const PAGE_SIZE = 30;
const [page, setPage] = useState(1);

// filteredProducts is already computed from the full list
const totalPages = Math.ceil(filteredProducts.length / PAGE_SIZE);
const pagedProducts = filteredProducts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

// When search/category filter changes, reset page
useEffect(() => { setPage(1); }, [searchQuery, selectedCategory]);
```

### Anti-Patterns to Avoid

- **Loading all rows then slicing in JS for large tables:** Orders and customers can have thousands of rows. Fetching all of them to show 30 is a performance regression, not a fix. Use server-side `.range()`.
- **Forgetting to reset page to 1 on filter change:** If a user is on page 5 and changes the status filter, the new result set may have only 2 pages. Not resetting causes a "no results" state that confuses users.
- **Forgetting `{ count: 'exact' }` in the Supabase select:** Without it, `count` is `null` and `totalPages` cannot be computed. Verified: audit-logs uses `.select('*', { count: 'exact' })`.
- **Using `useSearchParams` without Suspense boundary:** In Next.js 14 App Router, `useSearchParams()` requires the component to be wrapped in `<Suspense>`. Since all five pages are already simple `'use client'` components without Suspense, avoid URL-based approach unless specifically requested.
- **Applying `.range()` before filter clauses:** Supabase query builder executes filters before the range window, so order matters — `.range()` should come after all `.eq()`, `.gte()`, `.lte()` calls. The audit-logs implementation correctly applies `.range()` first in the chain but Supabase applies it last internally; to be safe, add `.range()` after all filter calls.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Total row count | SQL `COUNT(*)` via separate query | Supabase `{ count: 'exact' }` on same query | Supabase returns count as a header from a single RPC — no extra round-trip |
| Page-number window logic | Custom math | The pattern from audit-logs (already verified to work) | It already handles edge cases: first pages, last pages, fewer than 5 total pages |
| Pagination UI | Custom component | Extract and reuse the JSX from `audit-logs/page.tsx` | Already styled, accessible (disabled states), uses lucide-react already in project |

**Key insight:** The project already has a complete, tested pagination solution in audit-logs. Phase 6 is a mechanical application of that pattern to five more pages, plus extraction of the shared UI component.

---

## Affected Pages: Inventory Audit

### Pages That Need Pagination (CONFIRMED via codebase)

| Page | File | API Function | Current Limit | Approach |
|------|------|-------------|---------------|----------|
| Inventory - Stock tab | `inventory/page.tsx` | `api.getStockItems()` | None (fetches all `is_active=true`) | Client-side slice (stock items bounded by restaurant size; typically < 500) |
| Inventory - Waste Log tab | `inventory/page.tsx` (WasteTab component) | `api.getWastageLog()` | None | Server-side `.range()` — waste entries grow unbounded |
| Orders History | `orders/page.tsx` | `api.getOrders()` | None | Server-side `.range()` |
| Menu Manager | `admin/menu-manager/page.tsx` | `api.getProducts()` | None (dedup applied) | Client-side slice — products bounded; dedup needs full set |
| Customers (admin) | `admin/customers/page.tsx` | `api.getCustomers()` | Hardcoded `.limit(100)` | Server-side `.range()` — replace the 100-row hack |
| CRM | `crm/page.tsx` | `api.getCustomers()` | Hardcoded `.limit(100)` | Same server-side fix as admin/customers |
| Purchase Orders | `admin/purchase-orders/page.tsx` | `api.getPurchaseOrders()` | None | Client-side slice (POs bounded in practice; add if needed) |
| Shifts | `admin/shifts/page.tsx` | `api.getShiftHistory()` | None | Client-side slice (shifts per outlet: moderate) |

### Pages That Do NOT Need Pagination

| Page | Why Not |
|------|---------|
| Staff Manager | Staff count is small (< 50 per outlet) |
| Audit Logs | Already paginated |
| KDS / KDS-manage | Real-time active orders only — not a history list |
| POS | Active session only |
| Analytics | Aggregated data, not row lists |
| Stock History | Has `.limit(100)` already; add if scope grows |

---

## Common Pitfalls

### Pitfall 1: Filter + Page State Desync

**What goes wrong:** User is on page 4, changes a filter dropdown, the fetch runs with `page=4` and `filter=newValue`, gets 0 results because the filtered set has only 2 pages.

**Why it happens:** `page` state is not reset when filter state changes.

**How to avoid:** Every handler that changes a filter must also call `setPage(1)`. Pattern: use a single `load` callback that depends on all filter state + page; call `setPage(1)` from filter handlers.

**Warning signs:** "No results" shown when switching between filter values while on high page numbers.

### Pitfall 2: Missing `count: 'exact'` in Supabase Select

**What goes wrong:** `count` comes back as `null`, `Math.ceil(null / 30)` is `NaN`, pagination controls either don't render or show `NaN` pages.

**Why it happens:** Default Supabase select does not return count.

**How to avoid:** Always add `{ count: 'exact' }` as second arg to `.select()`: `.select('*, order_items(*)', { count: 'exact' })`.

**Warning signs:** `totalPages` is `NaN` in console; pagination controls missing.

### Pitfall 3: Breaking Existing `filteredItems` Logic (Inventory)

**What goes wrong:** The inventory page already computes `filteredItems` with `useMemo` for status/category/search filters, then renders the full result. Adding pagination must slice `filteredItems`, not `stockItems`.

**Why it happens:** Not reading existing filter chain carefully.

**How to avoid:** For inventory's client-side slice approach, the chain must be: `stockItems` → `filteredItems` (existing useMemo) → `pagedItems` (new slice). Never paginate the pre-filter set.

**Warning signs:** Pagination shows wrong total; searching while on page 2 shows stale results.

### Pitfall 4: `WasteTab` Uses Local State, Not Parent State

**What goes wrong:** `WasteTab` is a sub-component inside `inventory/page.tsx` that manages its own `entries` state. Pagination state must live inside `WasteTab`, not in the parent.

**Why it happens:** Assuming parent-controlled fetch pattern applies everywhere.

**How to avoid:** Add `page`/`setPage` state inside `WasteTab` component itself. The `getWastageLog` call inside `WasteTab` gets the paginated signature.

### Pitfall 5: CRM and Admin/Customers Both Call `getCustomers()`

**What goes wrong:** If `getCustomers()` is upgraded to a paginated signature, both `crm/page.tsx` and `admin/customers/page.tsx` need updating. Missing one causes a TypeScript error (if the return type changes) or silent behavior change.

**Why it happens:** Not checking all callers of the modified function.

**How to avoid:** After updating `getCustomers`, run `grep -rn "getCustomers" apps/web_dashboard/app/` to find all call sites. Keep the old unpaged function as a separate `getCustomersAll()` for any caller that needs the full list (e.g., the metrics cards in `admin/customers/page.tsx` compute aggregate stats — those may still need the full data, or be scoped to all-time stats from a separate aggregate query).

---

## Code Examples

Verified patterns from existing codebase:

### Supabase Server-Side Pagination (source: `app/lib/api-audit.ts`)

```typescript
// Source: app/lib/api-audit.ts lines 74-131
export async function getAuditLogs(filters: AuditLogFilters = {}): Promise<AuditLogPage> {
  const page = filters.page || 1;
  const pageSize = filters.pageSize || 50;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('audit_logs')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  // ... filter clauses ...

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    logs: (data || []).map(mapRow),
    total: count || 0,
    page,
    pageSize,
    totalPages: Math.ceil((count || 0) / pageSize),
  };
}
```

### Pagination UI Control (source: `app/(authenticated)/audit-logs/page.tsx` lines 548-598)

```typescript
// Source: audit-logs/page.tsx lines 548-598
{data && data.totalPages > 1 && (
  <div className="flex items-center justify-between mt-6">
    <p className="text-sm text-slate-500">
      Page {data.page} of {data.totalPages} &middot; {data.total.toLocaleString()} total
    </p>
    <div className="flex items-center gap-2">
      <button
        onClick={() => handlePageChange(data.page - 1)}
        disabled={data.page <= 1}
        className="p-2 rounded-lg border border-white/10 bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
      >
        <ChevronLeft size={18} />
      </button>
      {/* page number window logic */}
      {Array.from({ length: Math.min(5, data.totalPages) }, (_, i) => {
        let pageNum: number;
        if (data.totalPages <= 5) { pageNum = i + 1; }
        else if (data.page <= 3) { pageNum = i + 1; }
        else if (data.page >= data.totalPages - 2) { pageNum = data.totalPages - 4 + i; }
        else { pageNum = data.page - 2 + i; }
        return (
          <button
            key={pageNum}
            onClick={() => handlePageChange(pageNum)}
            className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
              pageNum === data.page
                ? 'bg-rose-600 text-white'
                : 'border border-white/10 bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'
            }`}
          >
            {pageNum}
          </button>
        );
      })}
      <button
        onClick={() => handlePageChange(data.page + 1)}
        disabled={data.page >= data.totalPages}
        className="..."
      >
        <ChevronRight size={18} />
      </button>
    </div>
  </div>
)}
```

### Page State Management (source: `app/(authenticated)/audit-logs/page.tsx` lines 227-279)

```typescript
// Source: audit-logs/page.tsx — page + filter state pattern
const [filters, setFilters] = useState<AuditLogFilters>({ page: 1, pageSize: PAGE_SIZE });

function handleFilterChange(key: keyof AuditLogFilters, value: string) {
  const newFilters = { ...filters, page: 1, [key]: value || undefined }; // always reset page
  setFilters(newFilters);
}

function handlePageChange(newPage: number) {
  setFilters({ ...filters, page: newPage });
}
```

---

## State of the Art

| Old Approach | Current Approach | Impact |
|--------------|------------------|--------|
| Fetch all rows + client filter + `Array.slice` | Supabase `.range(from, to)` + `{ count: 'exact' }` | Only requested rows travel the wire; DB does the offset work |
| Per-page custom pagination UI | Shared `<Pagination>` component | One implementation, consistent style across all pages |
| Hardcoded `.limit(100)` in `getCustomers` | Proper server-side pagination | Shows all customers, not just first 100 |

---

## Open Questions

1. **Should the `Pagination` component use `bg-indigo-600` (project-wide accent) or `bg-rose-600` (audit-logs specific)?**
   - What we know: Audit-logs uses rose; every other page in the app uses indigo.
   - Recommendation: Use `bg-indigo-600` for the shared component to match project convention. Audit-logs page can keep its rose styling (it has its own inline JSX until we decide to migrate it).

2. **Should `admin/customers` and `crm` share the same paginated API call?**
   - What we know: Both currently call `getCustomers()`. The admin/customers page also computes aggregate metrics (totalRevenue, AOV, retention) from the full customer list using `calculateCustomerMetrics()`.
   - Recommendation: Add `getCustomersPaged()` for the list view. Keep `getCustomers()` (or rename to `getCustomersAll()`) for aggregate metric computation — or compute metrics server-side via a separate count/sum query.

3. **What page size: 30 or 50?**
   - What we know: Audit-logs uses 50. Requirements say "30–50". The screen real estate on these pages (card grid for orders, table rows for customers/inventory) fits 30 items comfortably without excessive scroll.
   - Recommendation: Use `PAGE_SIZE = 30` as the project-wide constant. Easier to navigate than 50 for dense tables.

---

## Sources

### Primary (HIGH confidence)

- `app/lib/api-audit.ts` — Complete server-side pagination implementation with Supabase; directly inspected
- `app/(authenticated)/audit-logs/page.tsx` — Complete pagination UI with page-window logic, filter reset, loading state; directly inspected
- `app/lib/api.ts` — All five target API functions inspected: `getOrders` (line 906), `getProducts` (line 66), `getStockItems` (line 1589), `getCustomers` (line 2428), `getWastageLog` (line 2101)
- `app/(authenticated)/inventory/page.tsx` — Full page inspected including `WasteTab` sub-component (line 2575)
- `app/(authenticated)/orders/page.tsx` — Inspected; full unbounded fetch confirmed
- `app/(authenticated)/admin/menu-manager/page.tsx` — Inspected; full unbounded fetch confirmed
- `app/(authenticated)/admin/customers/page.tsx` — Inspected; full unbounded fetch confirmed
- `app/(authenticated)/crm/page.tsx` — Inspected; same `getCustomers()` call confirmed
- `@supabase/supabase-js` ^2.93.3 — `.range()` and `{ count: 'exact' }` verified in existing codebase usage

### Secondary (MEDIUM confidence)

- `app/lib/edge-api.ts` line 832 — Edge API already supports `limit`/`offset` params for inventory endpoint (not used by the main inventory page currently)
- `app/(authenticated)/khata-book/components/LedgerTab.tsx` line 341 — "Load More" (offset-append) pattern also present in codebase as alternative

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new libraries; patterns verified directly in codebase
- Architecture: HIGH — reference implementation (`api-audit.ts` + `audit-logs/page.tsx`) fully inspected
- Pitfalls: HIGH — identified from reading all five target pages' actual code; not speculative
- Page-size recommendation (30): MEDIUM — reasonable UX judgment; not blocked by any technical constraint

**Research date:** 2026-03-06
**Valid until:** 2026-04-06 (stable pattern; no dependency on fast-moving external APIs)
