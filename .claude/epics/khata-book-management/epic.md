---
name: khata-book-management
status: backlog
created: 2026-02-17T01:57:47Z
progress: 0%
prd: .claude/prds/khata-book-management.md
github: [Will be updated when synced to GitHub]
---

# Epic: Khata Book Management System

## Overview

Rebuild the khata-book page from a simple two-tab view (All/Overdue) into a full 5-tab management system. The backend (edge function + tables + RPCs) is already 90% complete — this epic is primarily frontend work with a few new RPCs for aging analytics and paginated ledger queries.

## Architecture Decisions

1. **Rewrite page.tsx with tab router** — Replace current `all | overdue` tabs with `dashboard | customers | ledger | reminders | settings`. Keep existing component files but add new ones alongside them.

2. **Reuse existing edge function** — The `supabase/functions/khata/index.ts` already handles dashboard stats, ledger queries, payments, waivers, reminders, and schedules. No new edge function needed. Only add 2 new RPCs for aging data and paginated ledger.

3. **API calls via fetch to edge function** — Continue the existing pattern of calling the khata edge function via `fetch()` with auth headers (not Supabase client SDK). This keeps all business logic in one place.

4. **Component-per-tab pattern** — Same pattern as kds-manage: each tab is a separate function component receiving shared state as props. This keeps the main page.tsx manageable.

5. **Dialogs for mutations** — Credit limit edit, waiver, add/edit customer all use dialog components (not inline edit or browser prompts). Reuse existing RecordPaymentDialog.

6. **CSV export via client-side generation** — No server-side PDF generation (out of scope). CSV export built with simple `Blob` + `URL.createObjectURL`.

## Technical Approach

### New Database RPCs (1 migration file)

| RPC | Purpose |
|-----|---------|
| `get_khata_aging(p_outlet_id)` | Returns aging buckets (0-7d, 7-30d, 30-60d, 60+d) with customer counts and amounts |
| `get_khata_ledger_paginated(p_outlet_id, p_customer_id, p_type, p_offset, p_limit)` | Paginated ledger with filters, returns entries + total_count |
| `get_khata_top_borrowers(p_outlet_id, p_limit)` | Top N borrowers by outstanding amount |

### Frontend Components

**Existing (keep/modify):**
- `KhataSummaryCards.tsx` — Add aging data display
- `KhataCustomerList.tsx` — Add credit limit column, action buttons, inline toggle
- `KhataLedgerDialog.tsx` — Add pagination, type filter
- `RecordPaymentDialog.tsx` — No changes needed

**New components:**
- `page.tsx` — Rewrite with 5-tab structure
- `DashboardTab.tsx` — Summary cards + aging chart + recent activity + top borrowers
- `CustomersTab.tsx` — Full CRUD table, search, bulk actions, action buttons
- `LedgerTab.tsx` — Global paginated ledger with filters
- `RemindersTab.tsx` — Reminder schedule CRUD + message log table
- `SettingsTab.tsx` — Default credit limit, overdue threshold, localStorage
- `CreditLimitDialog.tsx` — Styled dialog replacing browser prompt
- `WaiverDialog.tsx` — Amount + reason + confirmation
- `AddEditCustomerDialog.tsx` — Name, phone, credit limit, credit enabled

### API Layer

All calls go through the existing khata edge function. New frontend helper functions in page.tsx or a local `khata-api.ts`:
- `fetchAgingData(outletId)` — calls new RPC
- `fetchPaginatedLedger(outletId, filters)` — calls new RPC
- `fetchTopBorrowers(outletId)` — calls new RPC
- `recordWaiver(customerId, amount, reason)` — calls existing `action=waive`
- `setReminderSchedule(days, template, isActive)` — calls existing `action=set-reminder-schedule`
- `fetchMessageLogs(customerId?)` — calls existing `action=message-logs`
- `addCustomer(name, phone, creditLimit)` — Supabase insert to customers table
- `updateCustomer(id, data)` — Supabase update
- `exportCSV(data, filename)` — Client-side CSV generation

### Infrastructure
- No new edge functions or deployments needed
- Real-time subscription pattern continues (existing)
- localStorage for settings (same as KDS)

## Implementation Strategy

### Phase 1: Database + API helpers (Task 1)
New migration with RPCs + khata API helper file

### Phase 2: Page restructure + Dashboard (Task 2)
Rewrite page.tsx with tab router, move existing summary into DashboardTab with aging

### Phase 3: Customer management (Task 3)
CustomersTab with CRUD + CreditLimitDialog + WaiverDialog + AddEditCustomerDialog

### Phase 4: Ledger + Pagination (Task 4)
LedgerTab with paginated queries, filters, type badges

### Phase 5: Reminders + Settings (Task 5)
RemindersTab (schedule CRUD + message logs) + SettingsTab

### Phase 6: Export + Polish (Task 6)
CSV export, error states, loading states, mobile responsive

## Task Breakdown Preview

- [ ] Task 1: Database RPCs (aging, paginated ledger, top borrowers)
- [ ] Task 2: Page restructure + Dashboard tab (rewrite page.tsx, DashboardTab with aging/activity/top borrowers)
- [ ] Task 3: Customers tab + dialogs (CustomersTab, CreditLimitDialog, WaiverDialog, AddEditCustomerDialog)
- [ ] Task 4: Ledger tab with pagination and filters
- [ ] Task 5: Reminders tab (schedule CRUD + message logs) + Settings tab
- [ ] Task 6: CSV export, error boundaries, loading states, polish

## Dependencies

- Existing `khata_entries`, `whatsapp_messages`, `reminder_schedules` tables
- Existing `borrow_with_credit_check` RPC
- Existing `supabase/functions/khata/index.ts` edge function (all POST/GET actions)
- Existing components: KhataSummaryCards, KhataCustomerList, KhataLedgerDialog, RecordPaymentDialog
- Customers table with `credit_limit` and `credit_enabled` columns (already added)

## Success Criteria (Technical)

- `npm run build` passes with 0 errors
- All 5 tabs render correctly
- Paginated ledger handles 10K+ entries without timeout
- Credit limit dialog replaces all browser `prompt()` calls
- Waiver action accessible only to owner role
- CSV export works for customer list and individual ledger
- Real-time updates work across all tabs
- Mobile-responsive layout

## Estimated Effort

- **6 tasks**, mostly frontend
- **Task 1** (DB): Small — 3 RPCs
- **Tasks 2-5** (UI): Medium each — component creation + wiring
- **Task 6** (Polish): Small — export + error handling
- **Parallel potential**: Tasks 4 and 5 can run parallel after Task 2 completes

## Tasks Created
- [ ] 001.md - Database RPCs + API helpers (parallel: true)
- [ ] 002.md - Page restructure + Dashboard tab (parallel: false, depends on 001)
- [ ] 003.md - Customers tab + Credit/Waiver/Add dialogs (parallel: true, depends on 001+002)
- [ ] 004.md - Ledger tab with pagination and filters (parallel: true, depends on 001+002)
- [ ] 005.md - Reminders tab + Settings tab (parallel: true, depends on 001+002)
- [ ] 006.md - CSV export, error boundaries, polish (parallel: false, depends on 003+004+005)

Total tasks: 6
Parallel tasks: 4 (001, 003, 004, 005)
Sequential tasks: 2 (002, 006)
Estimated total effort: 29 hours

## Files Modified

| File | Changes |
|------|---------|
| `supabase/migrations/20260217160000_khata_management_rpcs.sql` | NEW — aging, paginated ledger, top borrowers RPCs |
| `apps/web_dashboard/app/(authenticated)/khata-book/page.tsx` | REWRITE — 5-tab structure |
| `apps/web_dashboard/app/(authenticated)/khata-book/components/DashboardTab.tsx` | NEW |
| `apps/web_dashboard/app/(authenticated)/khata-book/components/CustomersTab.tsx` | NEW |
| `apps/web_dashboard/app/(authenticated)/khata-book/components/LedgerTab.tsx` | NEW |
| `apps/web_dashboard/app/(authenticated)/khata-book/components/RemindersTab.tsx` | NEW |
| `apps/web_dashboard/app/(authenticated)/khata-book/components/SettingsTab.tsx` | NEW |
| `apps/web_dashboard/app/(authenticated)/khata-book/components/CreditLimitDialog.tsx` | NEW |
| `apps/web_dashboard/app/(authenticated)/khata-book/components/WaiverDialog.tsx` | NEW |
| `apps/web_dashboard/app/(authenticated)/khata-book/components/AddEditCustomerDialog.tsx` | NEW |
| `apps/web_dashboard/app/(authenticated)/khata-book/khata-api.ts` | NEW — API helper functions |
| `apps/web_dashboard/app/(authenticated)/khata-book/components/KhataSummaryCards.tsx` | MODIFY — accept aging data |
| `apps/web_dashboard/app/(authenticated)/khata-book/components/KhataCustomerList.tsx` | MODIFY — add credit columns, actions |
| `apps/web_dashboard/app/(authenticated)/khata-book/components/KhataLedgerDialog.tsx` | MODIFY — add pagination |
