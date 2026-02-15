---
name: kds_implementation_plan
status: in-progress
created: 2026-02-15T10:40:35Z
updated: 2026-02-15T12:49:48Z
progress: 10%
prd: .claude/prds/kds_implementation_plan.md
github: https://github.com/Obulesu003/maapos/issues/37
---

# Epic: KDS System Enhancement

## Overview
Comprehensive enhancement of the Kitchen Display System to fix critical technical debt, improve performance to handle 200+ orders, and add advanced features that will reduce late orders by 50% while providing actionable analytics for managers.

**Business Impact:**
- Reduce late orders from 25% → <12%
- Reduce average prep time from 18min → 15min
- Save managers 5h/week through automation
- Improve staff satisfaction from 6/10 → 8/10

## Architecture Decisions

### 1. Multi-tenancy Architecture
**Decision:** Implement outlet-scoped filtering at the database RPC level
**Rationale:**
- Prevents data leakage between outlets
- Enables Row Level Security (RLS) policies
- Cleaner than client-side filtering
**Impact:** All queries must include outlet context from auth

### 2. Type Safety Strategy
**Decision:** Shared type definitions with strict TypeScript configuration
**Rationale:**
- Eliminate runtime type errors
- Better IDE autocomplete
- Easier refactoring
**Implementation:** Create `types/` directory with domain models, eliminate `any` and `as unknown`

### 3. Performance Optimization Approach
**Decision:** Virtual scrolling + memoization + request batching
**Rationale:**
- Virtual scrolling handles unlimited orders without DOM bloat
- Memoization prevents unnecessary re-renders from timer ticks
- Request batching reduces API calls
**Target:** 60fps with 200+ orders, <2s page load

### 4. Real-time Architecture
**Decision:** Keep hybrid Supabase Realtime + polling approach, optimize intervals
**Rationale:**
- Realtime may not work in all networks (firewalls, corporate proxies)
- Polling provides reliability fallback
- Current implementation just needs optimization
**Optimization:** Reduce poll frequency from 10s → 30s when Realtime confirmed working

### 5. Analytics Backend
**Decision:** Pre-computed aggregates with materialized views
**Rationale:**
- Real-time chart queries would be too slow on large datasets
- Refresh aggregates every 5 minutes
- Instant dashboard loads
**Implementation:** Database functions + scheduled jobs

### 6. Feature Flag System
**Decision:** Simple database-driven feature flags per outlet
**Rationale:**
- Enable gradual rollout
- Instant rollback capability
- A/B testing potential
**Implementation:** `outlet_features` table with boolean flags

## Technical Approach

### Frontend Architecture

#### Component Hierarchy Optimization
```
KdsDisplayPage (wrapper)
├── KdsSocketProvider (data/realtime)
├── KdsHeader (actions)
├── KdsStationBar (filtering)
└── VirtualizedOrderGrid (performance)
    └── KdsOrderCard (memoized)
        └── KdsItemRow (memoized)
```

**Key Changes:**
- Virtualize order grid to handle 200+ orders
- Memoize cards to prevent re-renders on timer ticks
- Extract shared timer logic to context (single interval)

#### State Management Strategy
**Keep current reducer pattern**, extend with:
- Optimistic updates for all mutations
- Offline queue persistence (already exists, needs UI feedback)
- Normalized state shape for efficient updates

**No new libraries needed** - current `useKdsReducer` is sufficient

#### UI Component Reuse
**Leverage existing components:**
- `KdsHeader` - extend with new buttons (no rebuild)
- `KdsOrderCard` - add timer alerts (visual only, no structure change)
- `KdsStationBar` - already supports filtering (reuse for priority)

**New components needed:**
- `KdsOrderCardSkeleton` - loading state (simple, 50 lines)
- `KdsTimerAlert` - visual/audio alerts (100 lines)
- `KdsBatchActions` - multi-select toolbar (80 lines)

### Backend Services

#### API Layer
**Extend existing `/lib/api.ts`** - no new files needed:
- Add `getKdsHistory(limit, offset)` for recall
- Add `updateOutletFeatureFlags(outletId, flags)` for settings
- Add `getKdsAnalytics(outletId, startDate, endDate)` for charts

**No new RPC files** - leverage existing Supabase functions

#### Database Schema Extensions
**Minimal migrations:**
1. Add `outlet_id` to all KDS tables (multi-tenancy)
2. Add `priority_score` to `orders` table
3. Add `target_tat_minutes` to `kitchen_stations` table
4. Create `order_comments` table
5. Create `kds_analytics_cache` materialized view

**Total: 5 migrations** (not 20+)

#### Real-time Optimizations
**Modify existing socket context:**
- Adjust polling intervals based on connection quality
- Add debouncing to rapid status updates (batching)
- Filter events by outlet at subscription level

**No new WebSocket infrastructure** - use existing Supabase Realtime

### Infrastructure

#### Deployment Strategy
**Leverage existing Next.js deployment:**
- No infrastructure changes needed
- Use existing Vercel/similar hosting
- Database migrations via Supabase CLI

#### Monitoring
**Extend existing error handling:**
- Add error boundary around each layout mode
- Log errors to existing monitoring (Sentry/similar if configured)
- Track performance metrics with Web Vitals API (built into Next.js)

**No new services** - use existing infrastructure

#### Scaling Considerations
**Database:**
- Add indexes on `created_at`, `outlet_id`, `status` (one-time)
- Materialized view for analytics (auto-refresh every 5min)

**Frontend:**
- Virtual scrolling prevents DOM size issues
- Service worker caching (if offline support needed)

**No separate analytics service needed** - Supabase handles scale

## Implementation Strategy

### Simplified Approach: Incremental Enhancement
**Instead of rebuilding**, we're **extending existing code:**

1. **Foundation fixes** are mostly config/type changes (not rewrites)
2. **Performance** is adding optimization libraries (not refactoring)
3. **Features** extend existing components (not new pages)

### Development Phases (Simplified from 6 → 3)

**Phase A: Foundation & Performance (Weeks 1-4)**
- Combine Phase 0 + Phase 1 from PRD
- Fix critical bugs while adding performance improvements
- Single deployment cycle

**Phase B: Core Features (Weeks 5-9)**
- Combine Phase 2 + Phase 3 from PRD
- Add kitchen features + analytics together
- Features unlock analytics data

**Phase C: Advanced & Polish (Weeks 10-15)** - OPTIONAL
- Phase 4, 5, 6 from PRD
- Only if time permits
- Nice-to-haves, not critical path

### Risk Mitigation
1. **Performance Risk:** Benchmark with 500 test orders before rollout
2. **User Adoption Risk:** Make all new features optional via feature flags
3. **Rollback Risk:** Deploy with instant rollback capability (feature flags)
4. **Timeline Risk:** MVP is Phase A+B only (9 weeks), skip Phase C if needed

### Testing Approach
**Extend existing tests, don't rewrite:**
- Unit tests for new utility functions only
- E2E tests for critical flows (bump, recall, analytics)
- Performance tests with 200+ orders
- Manual QA in staging with real kitchen staff

**No new testing framework** - use existing setup

## Task Breakdown Preview

High-level task categories (10 tasks max as per requirement):

- [ ] **Task 1: Multi-tenancy Foundation** (Week 1)
  - Add outlet context to auth, update all queries, remove hardcoded IDs
  - Estimated: 12h

- [ ] **Task 2: Type Safety Refactor** (Week 1)
  - Create shared types, eliminate `any`/`as unknown`, standardize enums
  - Estimated: 10h

- [ ] **Task 3: Complete Recall System** (Week 2)
  - Backend RPC + UI wiring + audit logging
  - Estimated: 9h

- [ ] **Task 4: Error Handling & Network Resilience** (Week 2)
  - Error boundaries, offline queue UI, auto-retry logic
  - Estimated: 10h

- [ ] **Task 5: Performance Optimization** (Week 3-4)
  - Virtual scrolling, memoization, skeleton loaders, debouncing
  - Estimated: 16h

- [ ] **Task 6: Kitchen Timer & Priority System** (Week 5-6)
  - Configurable TAT, visual/audio alerts, drag-to-reorder, rush mode
  - Estimated: 18h

- [ ] **Task 7: Batch Operations & Communication** (Week 6-7)
  - Multi-select, batch actions, comment system with @mentions
  - Estimated: 16h

- [ ] **Task 8: Real-Time Analytics Dashboard** (Week 8-9)
  - Live charts, comparison metrics, efficiency calculations, heatmap
  - Estimated: 16h

- [ ] **Task 9: Alert System & Report Generation** (Week 9)
  - Configurable thresholds, notifications, PDF/Excel export
  - Estimated: 12h

- [ ] **Task 10: Advanced Features** (Week 10-15) - OPTIONAL
  - Prep predictions, staff management, inventory, voice commands, themes
  - Estimated: 60h (can be split into separate epic if needed)

**Total Estimated Effort:** 179h (119h for critical path, 60h optional)

## Dependencies

### External Dependencies
- Supabase Realtime must be stable (already in use)
- `react-window` or `@tanstack/react-virtual` (npm install)
- `@dnd-kit/core` for drag-and-drop (npm install)
- PDF generation library (e.g., `jspdf` or `react-pdf`)
- Excel export library (e.g., `xlsx`)

### Internal Dependencies
**Critical Path:**
- Task 1 (Multi-tenancy) blocks all feature work
- Task 2 (Type Safety) should complete before Task 5 (Performance)
- Task 6 (Kitchen Features) should precede Task 8 (Analytics) to generate data

**Parallel Work:**
- Tasks 3, 4 can run in parallel with Tasks 1, 2
- Tasks 5 (Performance) and 6 (Features) are independent
- Tasks 8, 9 (Analytics) can run together

### Prerequisite Work
- Database must support RLS (verify/enable)
- Supabase functions must support TypeScript (verify version)
- Auth system must expose outlet context (extend existing)

## Success Criteria (Technical)

### Phase A: Foundation & Performance (Weeks 1-4)
- [ ] Zero hardcoded UUIDs in codebase (grep search confirms)
- [ ] Zero TypeScript errors, no `any` types (build passes)
- [ ] Recall system functional (manual test)
- [ ] Error rate <0.1% (monitoring confirms)
- [ ] Page load <2s (Lighthouse score >90)
- [ ] 60fps with 200 orders (performance profiler confirms)

### Phase B: Core Features & Analytics (Weeks 5-9)
- [ ] Timer alerts reduce late orders by 50% (analytics confirm)
- [ ] Priority feature used 100+ times/day (usage metrics)
- [ ] Comment system adoption 80% (user surveys)
- [ ] Analytics dashboard daily usage by managers (tracking)
- [ ] 5+ reports exported per week (logs confirm)

### Phase C: Advanced & Polish (Weeks 10-15) - OPTIONAL
- [ ] Prep prediction accuracy >85% (validation tests)
- [ ] Staff feature adoption 100% (all active users)
- [ ] Voice command success rate >70% (usage logs)

### Quality Gates (All Phases)
- [ ] All E2E tests passing
- [ ] No console errors in production build
- [ ] Accessibility audit passes (axe DevTools)
- [ ] Performance budget met (<2s load, 60fps)
- [ ] Security audit passes (no exposed secrets, RLS working)

## Estimated Effort

### Overall Timeline
**Critical Path (MVP):** 9 weeks with 2 developers
- Phase A: 4 weeks (parallel work on foundation + performance)
- Phase B: 5 weeks (features + analytics)

**Full Implementation:** 15 weeks with 2 developers
- Includes all optional Phase C features

### Resource Requirements
**Ideal:** 2 Full-stack Developers
- Developer 1: Frontend focus (Tasks 5, 6, 7)
- Developer 2: Backend focus (Tasks 1, 2, 3, 4, 8, 9)

**Minimum:** 1 Full-stack Developer (sequential, 20 weeks)

### Critical Path Items
1. **Week 1:** Multi-tenancy (blocks everything) - CRITICAL
2. **Week 2:** Type safety + Recall (enables confident refactoring)
3. **Week 3-4:** Performance (needed before adding more features)
4. **Week 5-6:** Kitchen features (highest user value)
5. **Week 7-9:** Analytics (enables data-driven decisions)

**Weeks 10-15 are optional** - only pursue if time/budget allows

## Simplifications from Original Plan

### What We're NOT Building
1. **No new infrastructure** - use existing Supabase + Next.js
2. **No new libraries** (except 4 focused ones: virtualization, dnd, pdf, excel)
3. **No new pages** - extend existing KDS display, analytics, manage pages
4. **No new authentication** - extend existing auth context
5. **No new WebSocket service** - optimize existing Realtime integration
6. **No separate analytics backend** - use Supabase functions + materialized views

### How We Simplified
- **140 original tasks → 10 high-level tasks** (grouped logically)
- **6 phases → 3 phases** (combined related work)
- **316 hours → 179 hours** (eliminated redundancy, leveraged existing code)
- **15 weeks → 9 weeks MVP** (focus on critical path)

### Reuse Opportunities
- **Existing components:** 80% reuse, 20% new (vs. 50/50 in original plan)
- **Existing API:** Extend with 3 new functions (vs. 15+ new files)
- **Existing state:** Enhance reducer (vs. new state library)
- **Existing tests:** Extend coverage (vs. full rewrite)

## Tasks Created

- [x] #38 - Multi-tenancy Foundation (parallel: false) ✅ **COMPLETED**
- [ ] #39 - Type Safety Refactor (parallel: true)
- [ ] #40 - Complete Recall System (parallel: true)
- [ ] #41 - Error Handling & Network Resilience (parallel: true)
- [ ] #42 - Performance Optimization (parallel: true)
- [ ] #43 - Kitchen Timer & Priority System (parallel: true)
- [ ] #44 - Batch Operations & Communication (parallel: true)
- [ ] #45 - Real-Time Analytics Dashboard (parallel: false)
- [ ] #46 - Alert System & Report Generation (parallel: true)
- [ ] #47 - Advanced Features (OPTIONAL) (parallel: false)

**Task Summary:**
- Total tasks: 10
- Completed: 1
- In progress: 0
- Remaining: 9
- Parallel tasks: 7 (can be worked on simultaneously)
- Sequential tasks: 3 (have dependencies)
- Estimated total effort: 210h (119h for critical path without Task #47)
- Actual effort (Task #38): ~3h (under 12h estimate)
## Next Steps

1. **Stakeholder approval** of this simplified approach
2. **Create GitHub issues** for Tasks 1-9 (skip Task 10 for now)
3. **Set up feature flags** table in database
4. **Kick off Task 1** (Multi-tenancy) - highest priority, blocks everything
5. **Parallel work:** Once Task 1 done, start Tasks 2-4 in parallel
6. **Weekly sync** to track progress and adjust

**Recommended Starting Order:**
1. Week 1: Task 1 (critical blocker)
2. Week 2: Tasks 2, 3, 4 in parallel (foundation)
3. Week 3-4: Tasks 5, 6 in parallel (performance + features)
4. Week 5-6: Task 7 (communication features)
5. Week 7-8: Task 8 (analytics)
6. Week 9: Task 9 (alerts & reports)
7. Week 10+: Task 10 only if time/budget allows

---

**Epic Owner:** Development Team
**Technical Lead:** [To be assigned]
**Created:** 2026-02-15T10:40:35Z
**Status:** Backlog - Awaiting Approval
