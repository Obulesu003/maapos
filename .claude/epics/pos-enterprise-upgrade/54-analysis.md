---
issue: 54
title: Advanced Menu & Delivery Integration
analyzed: 2026-02-16T16:01:04Z
estimated_hours: 22
parallelization_factor: 2.8
---

# Parallel Work Analysis: Issue #54

## Overview
Two major feature areas: (1) Menu enhancements — time-based scheduling, combo deals, allergen info, 86'd items. (2) Delivery & aggregator integration — Swiggy/Zomato webhook ingestion, auto-accept rules, commission tracking, delivery assignment.

## Parallel Streams

### Stream A: Database Migration
**Scope**: All new tables (menu_schedules, product_schedules, combo_deals, combo_items, allergen_info, delivery_addresses) + ALTER on products and aggregator_orders
**Files**:
- `migrations/pos-enterprise/07_menu_delivery.sql`
**Agent Type**: database-specialist
**Can Start**: immediately
**Estimated Hours**: 3
**Dependencies**: none

### Stream B: Menu Edge Functions + Schedule/Combo UI
**Scope**: Edge Function for schedule CRUD, combo CRUD, allergen CRUD, 86'd toggle. Admin pages for schedule editor and combo deal editor
**Files**:
- `supabase/functions/menu/index.ts`
- `apps/web_dashboard/app/(authenticated)/menu/schedules/page.tsx` (new)
- `apps/web_dashboard/app/(authenticated)/menu/combos/page.tsx` (new)
**Agent Type**: fullstack-specialist
**Can Start**: after Stream A (needs tables)
**Estimated Hours**: 7
**Dependencies**: Stream A

### Stream C: POS Menu Integration
**Scope**: Schedule-based product filtering in MenuGrid, allergen icons on product cards, 86'd badge + block add-to-cart, combo handling in cart + receipt
**Files**:
- `apps/web_dashboard/app/(authenticated)/pos/components/MenuGrid.tsx`
- `apps/web_dashboard/app/(authenticated)/pos/page.tsx` (combo cart logic)
- `apps/web_dashboard/app/lib/print-service.ts` (combo breakdown)
**Agent Type**: frontend-specialist
**Can Start**: after Stream A (needs schema for types)
**Estimated Hours**: 6
**Dependencies**: Stream A

### Stream D: Aggregator Integration
**Scope**: Aggregator webhook endpoint, auto-accept rules engine, commission tracking, KDS source badge, delivery assignment
**Files**:
- `supabase/functions/aggregator/index.ts` (new)
- `apps/web_dashboard/app/(authenticated)/aggregator/page.tsx` (extend existing)
**Agent Type**: backend-specialist
**Can Start**: after Stream A (needs ALTER on aggregator_orders)
**Estimated Hours**: 6
**Dependencies**: Stream A

## Coordination Points

### Shared Files
- `apps/web_dashboard/app/(authenticated)/pos/page.tsx` — Stream C modifies cart logic
- `apps/web_dashboard/app/lib/print-service.ts` — Stream C adds combo format

### Sequential Requirements
1. Migration must complete first (A → B, C, D)
2. Streams B, C, D can run in parallel after A

## Conflict Risk Assessment
- **Low Risk**: After migration, each stream works on distinct files

## Parallelization Strategy
**Recommended Approach**: hybrid
Complete Stream A first, then launch B, C, D in parallel.

## Expected Timeline

With parallel execution:
- Wall time: ~10 hours (A=3h, then max(B=7h, C=6h, D=6h) = 7h → total 10h)
- Total work: 22 hours
- Efficiency gain: 55%

Without parallel execution:
- Wall time: 22 hours
