---
name: addons-and-khata-book
status: backlog
created: 2026-02-16T01:01:03Z
progress: 0%
prd: .claude/prds/addons-and-khata-book.md
github: https://github.com/Obulesu003/maapos/issues/59
updated: 2026-02-16T01:13:30Z
---

# Epic: Add-ons Management & Khata Book

## Overview

Two features built on existing infrastructure:

1. **Add-ons Management** — Admin UI + Edge Function for CRUD on the existing `modifier_groups`, `modifier_options`, `product_modifiers` tables. The POS-side `ModifierDialog` already renders modifiers — this epic fills the management gap so owners can actually populate modifier data.

2. **Khata Book** — Full credit/borrow system with new DB tables (`khata_entries`, `whatsapp_messages`, `reminder_schedules`), columns on `customers` (`credit_limit`, `credit_enabled`), Edge Functions (`/khata`, `/whatsapp`), POS payment integration ("Borrow" method), and a dashboard page.

## Architecture Decisions

- **Leverage existing modifier tables** — No schema changes needed for add-ons; just build the management UI and API layer on top of `modifier_groups`, `modifier_options`, `product_modifiers`
- **Append-only khata ledger** — `khata_entries` uses SELECT + INSERT only RLS (like `audit_logs_v2`), ensuring data integrity
- **WhatsApp provider abstraction** — A thin adapter layer so the owner can switch between Meta Cloud API, Twilio, or Gupshup by changing env vars
- **Merge WhatsApp into khata Edge Function** — Instead of a separate `/whatsapp` function, handle send-reminder and webhook within `/khata` to reduce function count
- **Reuse existing patterns** — Same `withAuth`, `success/error`, `validateBody` patterns as all other Edge Functions

## Technical Approach

### Frontend
- Add-ons management as a new tab/section within the existing `/menu` page (not a new route)
- Khata Book as a new route `/khata-book` with dashboard, customer list, and ledger dialog
- Update `PaymentDialog.tsx` to add "Borrow" as 5th payment method with credit check

### Backend
- `/modifiers` Edge Function — CRUD for groups, options, product assignments
- `/khata` Edge Function — Dashboard stats, ledger, payments, credit limits, WhatsApp reminders
- Migration SQL — New tables + ALTER customers for credit fields

### Integration Points
- POS page already loads product modifiers via `getProducts()` API — no POS changes needed once modifiers are populated
- `ModifierDialog` already renders modifiers — just needs data
- `PaymentDialog` needs "Borrow" button added with customer/credit validation

## Task Breakdown Preview

- [ ] Task 1: Modifiers Edge Function (CRUD API for groups, options, product assignments)
- [ ] Task 2: Add-ons Management UI (admin interface within /menu page)
- [ ] Task 3: Khata Book DB migration (new tables, ALTER customers, RLS policies)
- [ ] Task 4: Khata Edge Function (ledger, payments, credit limits, dashboard stats)
- [ ] Task 5: Khata Book Dashboard page (UI with summary cards, customer list, ledger dialog)
- [ ] Task 6: POS Borrow Payment integration (PaymentDialog update, credit check, order flow)
- [ ] Task 7: WhatsApp Integration (provider abstraction, send reminders, webhook, message log)

## Dependencies

- Existing `modifier_groups`, `modifier_options`, `product_modifiers` tables (from initial migration)
- Existing `customers` table with phone field
- Existing Edge Function shared modules (`_shared/auth.ts`, `_shared/cors.ts`, `_shared/response.ts`)
- Existing `PaymentDialog.tsx` and POS order flow
- WhatsApp Business API provider account (external dependency)

## Success Criteria (Technical)

- Modifier CRUD operations complete in < 200ms
- Khata dashboard aggregation query returns in < 500ms for 500+ customers
- Append-only ledger enforced at RLS level (no UPDATE/DELETE policies)
- WhatsApp messages queued and sent with delivery status tracking
- Credit limit enforcement prevents over-borrowing at POS checkout

## Estimated Effort

- 7 tasks total
- Tasks 1-2 (Add-ons): Independent, can run in parallel
- Tasks 3-4 (Khata backend): Sequential (migration before Edge Function)
- Tasks 5-7 (Khata frontend + integrations): Depend on Task 3-4
- Critical path: Task 3 → Task 4 → Task 6

## Tasks Created
- [ ] #60 - Modifiers Edge Function (parallel: true)
- [ ] #61 - Add-ons Management UI (parallel: false, depends on #60)
- [ ] #62 - Khata Book DB Migration (parallel: true)
- [ ] #63 - Khata Edge Function (parallel: false, depends on #62)
- [ ] #64 - Khata Book Dashboard Page (parallel: false, depends on #63)
- [ ] #65 - POS Borrow Payment Integration (parallel: true, depends on #63)
- [ ] #66 - WhatsApp Integration & Reminder System (parallel: true, depends on #63)

Total tasks: 7
Parallel tasks: 4 (#60, #62, #65, #66)
Sequential tasks: 3 (#61, #63, #64)

Execution waves:
- Wave 1: #60 + #62 (parallel — add-ons API + khata migration)
- Wave 2: #61 + #63 (parallel — add-ons UI + khata API)
- Wave 3: #64 + #65 + #66 (parallel — dashboard + POS borrow + WhatsApp)
