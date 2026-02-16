---
issue: 59
title: "Epic: Add-ons Management & Khata Book"
analyzed: 2026-02-16T16:01:04Z
estimated_hours: 28
parallelization_factor: 2.8
---

# Parallel Work Analysis: Issue #59

## Overview
Two independent feature sets: (1) Add-ons/Modifiers Management — Admin CRUD UI + Edge Function on existing modifier_groups/modifier_options/product_modifiers tables. (2) Khata Book — Full credit system with new DB tables, Edge Functions, POS "Borrow" payment integration, dashboard page, and WhatsApp reminders.

## Parallel Streams

### Stream A: Modifiers Edge Function (Issue #60)
**Scope**: CRUD API for modifier groups, options, and product assignments on existing tables
**Files**:
- `supabase/functions/modifiers/index.ts` (new)
**Agent Type**: backend-specialist
**Can Start**: immediately
**Estimated Hours**: 4
**Dependencies**: none

### Stream B: Add-ons Management UI (Issue #61)
**Scope**: Admin UI within /menu page for managing modifier groups, options, product assignments
**Files**:
- `apps/web_dashboard/app/(authenticated)/menu/page.tsx` or new tab/section
**Agent Type**: frontend-specialist
**Can Start**: after Stream A (needs API)
**Estimated Hours**: 4
**Dependencies**: Stream A

### Stream C: Khata DB Migration (Issue #62)
**Scope**: New tables (khata_entries, reminder_schedules), ALTER customers (credit_limit, credit_enabled), RLS policies (append-only ledger)
**Files**:
- `migrations/pos-enterprise/09_khata_book.sql` (already partially created)
**Agent Type**: database-specialist
**Can Start**: immediately (parallel with Stream A)
**Estimated Hours**: 3
**Dependencies**: none

### Stream D: Khata Edge Function (Issue #63)
**Scope**: Dashboard stats, ledger operations, payment recording, credit limit management, WhatsApp reminder sending
**Files**:
- `supabase/functions/khata/index.ts` (already partially created)
- `supabase/functions/_shared/whatsapp.ts` (already created)
**Agent Type**: backend-specialist
**Can Start**: after Stream C (needs tables)
**Estimated Hours**: 5
**Dependencies**: Stream C

### Stream E: Khata Dashboard + POS Borrow + WhatsApp (Issues #64, #65, #66)
**Scope**: Khata book dashboard page, POS Borrow payment method integration with credit check, WhatsApp reminder system with provider abstraction
**Files**:
- `apps/web_dashboard/app/(authenticated)/khata-book/page.tsx` (new)
- `apps/web_dashboard/app/(authenticated)/pos/components/dialogs/PaymentDialog.tsx` (Borrow method already partially wired)
**Agent Type**: fullstack-specialist
**Can Start**: after Stream D (needs Khata API)
**Estimated Hours**: 12
**Dependencies**: Stream D

## Coordination Points

### Shared Files
- `apps/web_dashboard/app/(authenticated)/pos/components/dialogs/PaymentDialog.tsx` — Stream E adds Borrow credit check (already has Borrow button wired)

### Sequential Requirements
1. Stream A → Stream B (modifiers API before UI)
2. Stream C → Stream D → Stream E (khata migration → API → UI)
3. Streams A+B and C+D+E are fully independent of each other

## Conflict Risk Assessment
- **Low Risk**: Add-ons and Khata are completely separate feature trees

## Parallelization Strategy
**Recommended Approach**: hybrid

**Wave 1** (parallel): Stream A (Modifiers API) + Stream C (Khata migration)
**Wave 2** (parallel): Stream B (Add-ons UI) + Stream D (Khata API)
**Wave 3**: Stream E (Khata Dashboard + POS + WhatsApp)

## Expected Timeline

With parallel execution:
- Wall time: ~17 hours (critical path: C→D→E = 3+5+12 = 20h, but E can be split further)
- Total work: 28 hours
- Efficiency gain: 39%

Without parallel execution:
- Wall time: 28 hours

## Notes
- Prior commits already created: `09_khata_book.sql` migration, `khata/index.ts` Edge Function, `_shared/whatsapp.ts`. PaymentDialog already has "Borrow/Udhar" as 5th payment method with credit info fetching.
- Modifier tables already exist from initial schema — no migration needed for add-ons, just the management UI and API.
