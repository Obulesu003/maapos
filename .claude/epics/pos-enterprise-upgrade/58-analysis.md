---
issue: 58
title: Enterprise Analytics, Performance & Scale
analyzed: 2026-02-16T16:01:04Z
estimated_hours: 24
parallelization_factor: 3.0
---

# Parallel Work Analysis: Issue #58

## Overview
Four areas: (1) Cross-outlet analytics dashboards with charts. (2) Scheduled report delivery. (3) Performance optimization — code splitting, CDN images, connection pooling, query optimization. (4) Load testing + observability with Sentry.

## Parallel Streams

### Stream A: Analytics Dashboard & RPC Functions
**Scope**: Sales analytics SQL RPC functions, cross-outlet comparison, staff performance, payment distribution, peak hour heatmap. Dashboard page with chart components.
**Files**:
- `migrations/pos-enterprise/08_analytics.sql` (RPC functions + report_schedules)
- `apps/web_dashboard/app/(authenticated)/analytics/page.tsx` (extend existing)
- `apps/web_dashboard/app/(authenticated)/analytics/components/` (new chart components)
- `supabase/functions/reports/index.ts` (new analytics endpoints)
**Agent Type**: fullstack-specialist
**Can Start**: immediately
**Estimated Hours**: 8
**Dependencies**: none

### Stream B: Performance Optimization
**Scope**: Code splitting (lazy dialog imports), Next.js Image optimization for product images, client-side menu search, connection pooling config, database query optimization (EXPLAIN ANALYZE, indexes)
**Files**:
- `apps/web_dashboard/next.config.js` (Image CDN config)
- `apps/web_dashboard/app/(authenticated)/pos/page.tsx` (dynamic imports)
- `apps/web_dashboard/app/(authenticated)/pos/components/MenuGrid.tsx` (image optimization)
**Agent Type**: frontend-specialist
**Can Start**: immediately
**Estimated Hours**: 6
**Dependencies**: none

### Stream C: Scheduled Reports
**Scope**: Report schedule CRUD (daily/weekly/monthly), report types configuration, report_schedules table, email delivery stub
**Files**:
- `migrations/pos-enterprise/08_analytics.sql` (report_schedules table — share with A)
- `supabase/functions/reports/index.ts` (schedule endpoints)
**Agent Type**: backend-specialist
**Can Start**: immediately
**Estimated Hours**: 4
**Dependencies**: none

### Stream D: Load Testing & Observability
**Scope**: k6 load test script for 50 concurrent terminals, Sentry integration with source maps, custom metrics (throughput, latency, error rate), alerting configuration, structured logging with correlation IDs
**Files**:
- `tests/load/k6-pos-terminals.js` (new)
- `apps/web_dashboard/app/lib/sentry.ts` (new)
- `apps/web_dashboard/next.config.js` (Sentry source maps)
- `supabase/functions/_shared/logger.ts` (structured logging)
**Agent Type**: devops-specialist
**Can Start**: immediately
**Estimated Hours**: 6
**Dependencies**: none

## Coordination Points

### Shared Files
- `migrations/pos-enterprise/08_analytics.sql` — Streams A & C both contribute (combine)
- `supabase/functions/reports/index.ts` — Streams A & C both add endpoints
- `apps/web_dashboard/next.config.js` — Streams B & D both modify
- `apps/web_dashboard/app/(authenticated)/pos/page.tsx` — Stream B adds dynamic imports

### Sequential Requirements
1. Analytics RPC functions (A) before scheduled reports can reference them (C) — but can develop in parallel
2. Sentry setup (D) before performance baselines are meaningful

## Conflict Risk Assessment
- **Medium Risk**: Migration file and next.config.js shared across streams

## Parallelization Strategy
**Recommended Approach**: parallel
All 4 streams can start simultaneously. Coordinate shared files (migration, next.config.js).

## Expected Timeline

With parallel execution:
- Wall time: ~8 hours (max stream = A at 8h)
- Total work: 24 hours
- Efficiency gain: 67%

Without parallel execution:
- Wall time: 24 hours

## Notes
- Depends on Task 55 (audit logs) for compliance report feeds. Can stub audit data initially.
- k6 requires external install — document setup in README.
- Sentry requires DSN from external account.
