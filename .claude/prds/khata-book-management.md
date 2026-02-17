---
name: khata-book-management
description: Complete khata-book management system with credit limits, waivers, WhatsApp reminders, reports, and customer CRUD
status: backlog
created: 2026-02-17T01:56:21Z
---

# PRD: Khata Book Management System

## Executive Summary

The khata-book (credit/udhar ledger) has a solid backend foundation — append-only ledger, atomic credit checks, real-time subscriptions — but the frontend is incomplete. Key management features are either missing UI (waivers, adjustments, message logs), use browser prompts instead of proper forms (credit limits), or are entirely unbuilt (automated reminders, reports, customer CRUD). This PRD covers building out the full management experience with a tabbed layout.

## Problem Statement

Restaurant owners cannot effectively manage their credit customers because:
1. **No proper credit limit UI** — setting limits uses `prompt()`, no validation feedback
2. **No waiver capability** — API exists but zero UI to write off bad debts
3. **No automated reminders** — WhatsApp reminder infrastructure exists but scheduling is manual-only
4. **No message logs** — can't see if reminders were delivered/read
5. **No customer management** — can't add/edit/deactivate credit customers from khata page
6. **No reports or export** — no aging analysis, no CSV/PDF export
7. **No pagination** — ledger loads all entries, breaks with large histories

## User Stories

### US1: Restaurant Owner — Credit Limit Management
> As an owner, I want to set and modify credit limits for customers with a proper form, so I can control credit exposure.

**Acceptance Criteria:**
- [ ] Edit credit limit via styled dialog (not browser prompt)
- [ ] Toggle credit enabled/disabled per customer
- [ ] Show available credit = limit - outstanding
- [ ] Bulk enable/disable credit for multiple customers

### US2: Restaurant Owner — Debt Waiver
> As an owner, I want to write off uncollectable debts so my outstanding balance reflects reality.

**Acceptance Criteria:**
- [ ] Waiver dialog with amount, reason, and confirmation
- [ ] Owner-only access (role check)
- [ ] Waiver appears in ledger with "waiver" type badge
- [ ] Outstanding balance reduced immediately

### US3: Manager — WhatsApp Reminders
> As a manager, I want to configure automated payment reminders and see their delivery status.

**Acceptance Criteria:**
- [ ] Configure reminder schedules (e.g., remind after 3, 7, 14 days)
- [ ] View message log with delivery status (sent/delivered/read/failed)
- [ ] Manual "Send Reminder" button per customer
- [ ] Reminder templates configurable

### US4: Manager — Customer Management
> As a manager, I want to add, edit, and deactivate credit customers directly from the khata page.

**Acceptance Criteria:**
- [ ] Add new customer with name, phone, credit limit
- [ ] Edit customer details (name, phone, credit settings)
- [ ] Deactivate customer (soft delete, preserves history)
- [ ] Search and filter customers

### US5: Owner — Reports & Export
> As an owner, I want to see aging analysis and export ledger data for accounting.

**Acceptance Criteria:**
- [ ] Aging buckets: 0-7 days, 7-30 days, 30-60 days, 60+ days
- [ ] Export customer list with balances to CSV
- [ ] Export individual customer ledger to CSV
- [ ] Summary report: total outstanding, collections this month, waivers

### US6: Staff — Improved Ledger View
> As staff, I want a paginated, filterable ledger that works with large histories.

**Acceptance Criteria:**
- [ ] Paginated ledger (20 entries per page)
- [ ] Filter by type (borrow/payment/waiver/adjustment)
- [ ] Date range filter
- [ ] Running balance display

## Requirements

### Functional Requirements

**Tab Structure:**
1. **Dashboard** — Summary cards, aging chart, recent activity
2. **Customers** — Full CRUD table with credit settings
3. **Ledger** — Transaction history with filters and pagination
4. **Reminders** — Scheduled reminders + message logs
5. **Settings** — Default credit limit, overdue threshold, reminder templates

**Dashboard Tab:**
- Total outstanding, active borrowers, overdue count (existing)
- Aging analysis: bar chart with 0-7d, 7-30d, 30-60d, 60+d buckets
- Recent 10 transactions (all types)
- Top 5 borrowers by outstanding amount

**Customers Tab:**
- Searchable, sortable table: Name, Phone, Outstanding, Credit Limit, Status
- Add Customer button → dialog with name, phone, credit limit, credit enabled
- Inline edit for credit limit and enabled toggle
- Bulk actions: enable/disable credit
- Click row → opens ledger for that customer
- "Pay", "Waive", "Remind" action buttons per row

**Ledger Tab:**
- Global ledger (all customers) with customer name column
- Or filtered to single customer (from Customers tab click)
- Pagination: 20 per page with Load More
- Filters: type (borrow/payment/waiver/adjustment), date range, customer
- Each entry shows: date, customer, type badge, amount, balance_after, notes, payment method
- Record Payment button (opens existing dialog)
- Record Adjustment button (new — for corrections)

**Reminders Tab:**
- Active reminder schedules table (days_after_borrow, template, active toggle)
- Add/edit/delete reminder schedules
- Message log table: customer, phone, template, status, sent_at, delivered_at
- Status badges: queued (gray), sent (blue), delivered (green), read (green), failed (red)
- Filter by status, date range

**Settings Tab:**
- Default credit limit for new customers
- Overdue threshold (currently hardcoded 7 days)
- Auto-remind toggle
- Saved to localStorage (same pattern as KDS settings)

### Non-Functional Requirements
- Page load < 2s with 500+ customers
- Ledger pagination to handle 10K+ entries per customer
- Real-time updates continue working across all tabs
- Mobile-responsive layout

## Success Criteria
- Owner can set credit limits without browser prompt dialogs
- Owner can waive debts from the UI
- Manager can configure automated reminders
- Manager can see WhatsApp delivery status
- Staff can manage customers (add/edit) from khata page
- Outstanding balance is always accurate (no stale data)
- Ledger pagination works for high-volume customers

## Constraints & Assumptions
- WhatsApp Business API credentials already configured (env vars)
- Supabase edge functions handle backend logic (no new server needed)
- Existing append-only ledger design is correct and should not change
- Role-based access: borrow=any staff, payment/reminders=manager+, waive=owner
- Single outlet (hardcoded outlet_id pattern continues)

## Out of Scope
- Multi-outlet khata aggregation
- Interest/penalty calculations on overdue amounts
- Customer self-service portal (pay online)
- WhatsApp chatbot for payment collection
- Integration with external accounting software
- PDF invoice generation per customer

## Dependencies
- Existing `khata_entries` table and `borrow_with_credit_check` RPC
- Existing `whatsapp_messages` and `reminder_schedules` tables
- Existing Supabase edge function (`supabase/functions/khata/index.ts`)
- Existing components: KhataSummaryCards, KhataCustomerList, KhataLedgerDialog, RecordPaymentDialog
