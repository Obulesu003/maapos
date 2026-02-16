---
issue: 52
title: Customer Loyalty & CRM
analyzed: 2026-02-16T16:01:04Z
estimated_hours: 16
parallelization_factor: 2.7
---

# Parallel Work Analysis: Issue #52

## Overview
Loyalty points system with earn/burn, customer tiers (Bronze-Platinum), preferences tracking, feedback collection, birthday promotions, and customer analytics. New DB tables (loyalty_points, customer_tiers, order_feedback) and ALTER on customers.

## Parallel Streams

### Stream A: Database & Edge Function
**Scope**: Migration SQL (loyalty_points, customer_tiers, order_feedback, ALTER customers) + Edge Function CRUD for loyalty operations, tier calculation, feedback
**Files**:
- `migrations/pos-enterprise/06_loyalty_crm.sql`
- `supabase/functions/customers/index.ts`
**Agent Type**: backend-specialist
**Can Start**: immediately
**Estimated Hours**: 5
**Dependencies**: none

### Stream B: CRM Dashboard UI
**Scope**: Customer management page with tier badges, points balance, visit history, feedback, analytics (lifetime value, frequency)
**Files**:
- `apps/web_dashboard/app/(authenticated)/customers/page.tsx` (new or extend existing)
- `apps/web_dashboard/app/(authenticated)/crm/customers/[id]/page.tsx` (extend profile)
**Agent Type**: frontend-specialist
**Can Start**: immediately (mock data)
**Estimated Hours**: 5
**Dependencies**: none (uses mock until Stream A ready)

### Stream C: POS Integration
**Scope**: Show tier/points/preferences in CustomerSearchDialog, apply loyalty discount at checkout, earn points on order completion, feedback dialog after order
**Files**:
- `apps/web_dashboard/app/(authenticated)/pos/components/dialogs/CustomerSearchDialog.tsx`
- `apps/web_dashboard/app/(authenticated)/pos/page.tsx` (loyalty discount + earn)
- `apps/web_dashboard/app/(authenticated)/pos/components/dialogs/FeedbackDialog.tsx` (new)
- `apps/web_dashboard/app/lib/print-service.ts` (points earned on receipt)
**Agent Type**: frontend-specialist
**Can Start**: after Stream A (needs loyalty API)
**Estimated Hours**: 6
**Dependencies**: Stream A

## Coordination Points

### Shared Files
- `apps/web_dashboard/app/(authenticated)/pos/page.tsx` — Stream C modifies checkout flow

### Sequential Requirements
1. Migration before Edge Function (Stream A internal)
2. Edge Function before POS integration (A → C)

## Conflict Risk Assessment
- **Low Risk**: Each stream works on distinct pages

## Parallelization Strategy
**Recommended Approach**: hybrid
Launch Streams A & B simultaneously. Start C when A completes.

## Expected Timeline

With parallel execution:
- Wall time: ~11 hours (A+C = 11h critical path)
- Total work: 16 hours
- Efficiency gain: 31%

Without parallel execution:
- Wall time: 16 hours
