---
issue: 51
title: Payment Processing Hardening
analyzed: 2026-02-16T16:01:04Z
estimated_hours: 20
parallelization_factor: 2.5
---

# Parallel Work Analysis: Issue #51

## Overview
Production-grade payment processing: Razorpay webhook with HMAC verification, payment_transactions lifecycle table, refund workflow with manager approval, tip support, dynamic gateway config per outlet, end-of-day reconciliation. Much of the base work (payment_transactions migration, API routes, tip UI, dynamic UPI/Razorpay config) has already been completed in prior commits.

## Parallel Streams

### Stream A: Webhook & Signature Verification
**Scope**: Razorpay webhook endpoint with HMAC SHA256 verification, payment status lifecycle updates, retry handling
**Files**:
- `apps/web_dashboard/app/api/payments/webhook/route.ts` (already exists — harden)
- `supabase/functions/payments/index.ts`
**Agent Type**: backend-specialist
**Can Start**: immediately
**Estimated Hours**: 5
**Dependencies**: none

### Stream B: Refund Workflow
**Scope**: Refund request → manager approval → gateway processing → status update. New refunds table, UI for requesting/approving refunds
**Files**:
- `migrations/pos-enterprise/02_payment_transactions.sql` (add refunds table)
- `apps/web_dashboard/app/api/payments/refund/route.ts` (already exists — extend)
- `apps/web_dashboard/app/(authenticated)/pos/components/dialogs/RefundDialog.tsx` (new)
**Agent Type**: fullstack-specialist
**Can Start**: immediately
**Estimated Hours**: 6
**Dependencies**: none

### Stream C: Reconciliation & Reporting
**Scope**: End-of-day payment reconciliation report, totals by method, discrepancy flagging
**Files**:
- `apps/web_dashboard/app/(authenticated)/analytics/page.tsx` (payment section)
- `supabase/functions/reports/payment-reconciliation.ts` (new)
**Agent Type**: fullstack-specialist
**Can Start**: after Stream A (needs complete transaction data)
**Estimated Hours**: 5
**Dependencies**: Stream A

### Stream D: Multi-Gateway Architecture
**Scope**: Gateway config per outlet (Razorpay default, Stripe optional), gateway abstraction layer
**Files**:
- `apps/web_dashboard/app/lib/payment-gateway.ts` (refactor)
- `apps/web_dashboard/app/lib/api.ts` (gateway config type)
**Agent Type**: backend-specialist
**Can Start**: immediately
**Estimated Hours**: 4
**Dependencies**: none

## Coordination Points

### Shared Files
- `apps/web_dashboard/app/lib/payment-gateway.ts` — Streams A & D both modify
- `apps/web_dashboard/app/lib/api.ts` — Streams B & D add types

### Sequential Requirements
1. Webhook hardening before reconciliation (A → C)
2. Gateway abstraction should land before refund uses it (D before B ideally, but not blocking)

## Conflict Risk Assessment
- **Medium Risk**: payment-gateway.ts touched by multiple streams — coordinate commits

## Parallelization Strategy
**Recommended Approach**: hybrid
Launch Streams A, B, D simultaneously. Start C when A completes. Coordinate payment-gateway.ts changes.

## Expected Timeline

With parallel execution:
- Wall time: ~10 hours (A+C = 10h critical path)
- Total work: 20 hours
- Efficiency gain: 50%

Without parallel execution:
- Wall time: 20 hours

## Notes
- Prior commits already implemented: payment_transactions migration, API routes (create-order, verify, record-offline, refund, status, webhook), tip UI in PaymentDialog, dynamic UPI/Razorpay config via payment_settings table. This analysis covers the remaining hardening work.
