---
issue: 57
title: Held Orders & Split Billing
analyzed: 2026-02-16T16:01:04Z
estimated_hours: 16
parallelization_factor: 2.0
---

# Parallel Work Analysis: Issue #57

## Overview
Replace mocked held orders (uses alert()) with DB-backed implementation. Complete split billing feature (currently "Coming Soon" stub). Requires held_orders table + ALTER on orders for split columns, Edge Function, and full UI rewrites for both features.

## Parallel Streams

### Stream A: Database & Edge Function
**Scope**: Migration (held_orders table, ALTER orders for split columns), Edge Function for held order CRUD (hold, recall, expire, transfer) and split billing operations
**Files**:
- `migrations/pos-enterprise/04_held_orders_split.sql`
- `supabase/functions/held-orders/index.ts` (new)
**Agent Type**: backend-specialist
**Can Start**: immediately
**Estimated Hours**: 5
**Dependencies**: none

### Stream B: Held Orders UI
**Scope**: Rewrite held-orders page with real data, add hold action to POS, held order count badge, recall restoring full cart state, auto-expire display, table transfer
**Files**:
- `apps/web_dashboard/app/(authenticated)/pos/held-orders/page.tsx` (rewrite)
- `apps/web_dashboard/app/(authenticated)/pos/page.tsx` (hold action, badge)
**Agent Type**: frontend-specialist
**Can Start**: after Stream A (needs API)
**Estimated Hours**: 5
**Dependencies**: Stream A

### Stream C: Split Billing UI
**Scope**: Full SplitBillDialog implementation — equal split, by-item split, custom amount split, mixed payment methods per split, separate receipts
**Files**:
- `apps/web_dashboard/app/(authenticated)/pos/components/dialogs/SplitBillDialog.tsx` (new/rewrite)
- `apps/web_dashboard/app/lib/print-service.ts` (split receipt format)
**Agent Type**: frontend-specialist
**Can Start**: after Stream A (needs split schema)
**Estimated Hours**: 6
**Dependencies**: Stream A

## Coordination Points

### Shared Files
- `apps/web_dashboard/app/(authenticated)/pos/page.tsx` — Stream B adds hold action/badge
- `apps/web_dashboard/app/lib/print-service.ts` — Stream C adds split receipt

### Sequential Requirements
1. Migration + Edge Function before both UIs (A → B, C)
2. Streams B and C can run in parallel after A

## Conflict Risk Assessment
- **Low Risk**: After migration, held orders and split billing are separate features with distinct files

## Parallelization Strategy
**Recommended Approach**: hybrid
Complete Stream A first, then launch B and C in parallel.

## Expected Timeline

With parallel execution:
- Wall time: ~11 hours (A=5h + max(B=5h, C=6h) = 6h → total 11h)
- Total work: 16 hours
- Efficiency gain: 31%

Without parallel execution:
- Wall time: 16 hours

## Notes
- Depends on Task 53 (Zustand stores) for proper cart state snapshot/restore in held orders recall. If 53 is not complete, can use a simpler JSON snapshot approach.
