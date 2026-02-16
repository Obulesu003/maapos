---
issue: 50
title: Table Management & Reservations
analyzed: 2026-02-16T16:01:04Z
estimated_hours: 18
parallelization_factor: 2.5
---

# Parallel Work Analysis: Issue #50

## Overview
Build visual floor plan editor, reservation system with time slots, table merge/split, waitlist management, and full table status lifecycle. Requires new DB tables (floor_plans, reservations, waitlist) and ALTER on tables.

## Parallel Streams

### Stream A: Database & Edge Function
**Scope**: Migration SQL (floor_plans, reservations, waitlist, ALTER tables) + Edge Function for table/reservation/waitlist CRUD
**Files**:
- `migrations/pos-enterprise/05_tables_reservations.sql`
- `supabase/functions/tables/index.ts`
**Agent Type**: backend-specialist
**Can Start**: immediately
**Estimated Hours**: 6
**Dependencies**: none

### Stream B: Floor Plan Editor UI
**Scope**: Drag-and-drop table positioning on canvas, save/load floor plan JSON, render in POS
**Files**:
- `apps/web_dashboard/app/(authenticated)/tables/page.tsx`
**Agent Type**: frontend-specialist
**Can Start**: immediately (can mock data initially)
**Estimated Hours**: 7
**Dependencies**: none (uses mock data until Stream A ready)

### Stream C: Reservation & Waitlist UI
**Scope**: Reservation management page, waitlist queue, enhanced table selector in POS with status colors
**Files**:
- `apps/web_dashboard/app/(authenticated)/reservations/page.tsx`
- `apps/web_dashboard/app/(authenticated)/pos/page.tsx` (table selector enhancement)
**Agent Type**: frontend-specialist
**Can Start**: after Stream A completes (needs API)
**Estimated Hours**: 5
**Dependencies**: Stream A

## Coordination Points

### Shared Files
- `apps/web_dashboard/app/(authenticated)/pos/page.tsx` — Stream C modifies table selector

### Sequential Requirements
1. Migration SQL before Edge Function (Stream A internal)
2. Edge Function before Reservation UI (Stream A → Stream C)

## Conflict Risk Assessment
- **Low Risk**: Streams work on different pages/directories

## Parallelization Strategy
**Recommended Approach**: hybrid
Launch Streams A & B simultaneously. Start C when A completes.

## Expected Timeline

With parallel execution:
- Wall time: ~11 hours (A+C sequential = 11h, B runs in parallel at 7h)
- Total work: 18 hours
- Efficiency gain: 39%

Without parallel execution:
- Wall time: 18 hours
