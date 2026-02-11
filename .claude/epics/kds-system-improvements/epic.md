---
name: kds-system-improvements
status: backlog
created: 2026-02-11T10:07:57Z
progress: 0%
prd: .claude/prds/kds-system-improvements.md
github: https://github.com/Obulesu003/maapos/issues/11
---

# Epic: KDS System Production Readiness

## Overview

Transform the Kitchen Display System from "functional but unstable" to production-ready by fixing 5 critical bugs, addressing security vulnerabilities, optimizing performance, and adding enterprise-grade observability. The system currently suffers from revenue loss (₹50,000+/month from inventory bug), stability issues (2-3 crashes/day), and lacks monitoring capabilities.

**Technical Approach:** Incremental improvements over 4 weeks, prioritizing critical bug fixes first, then performance optimization, followed by code quality and enterprise features. Each phase can be deployed independently with minimal risk.

## Architecture Decisions

### 1. Error Handling Strategy
**Decision:** Implement centralized error handling with React Error Boundaries (frontend) and Express error middleware (backend)
**Rationale:** Prevents cascading failures; single malformed order shouldn't crash entire KDS display
**Impact:** Improved stability, better error visibility

### 2. Logging Framework
**Decision:** Winston for structured logging (backend), replace all 116 console.error calls
**Rationale:** JSON-formatted logs enable parsing, filtering by severity, integration with monitoring tools
**Alternative Considered:** Pino (rejected due to team familiarity with Winston)

### 3. Caching Strategy
**Decision:** Redis for product lists, station assignments, outlet settings
**Rationale:** Reduces DB load for frequently accessed, rarely changed data
**Cache Invalidation:** Event-driven invalidation on updates

### 4. Rate Limiting
**Decision:** express-rate-limit with in-memory store initially, migrate to Redis for multi-instance
**Rationale:** Quick implementation, easy upgrade path for scaling
**Limits:** Auth: 5/min, Orders: 20/min, General: 100/min

### 5. Monitoring & Observability
**Decision:** Sentry for error tracking, custom health check endpoints
**Rationale:** Sentry free tier sufficient (5k events/month), health checks enable Kubernetes probes
**Metrics:** Response time, error rate, inventory accuracy, KDS uptime

### 6. Database Optimization
**Decision:** Batch queries using Drizzle ORM's `inArray()`, connection pooling
**Rationale:** Eliminates N+1 queries, reduces order creation time from 2-5s to <500ms
**No Schema Changes:** Leverage existing indexes, optimize queries only

## Technical Approach

### Frontend Components

#### Error Resilience
- **KdsErrorBoundary Component** (new)
  - Wraps KdsTvLayout, KdsOrderCard, KdsItemRow
  - Catches component crashes, shows fallback UI
  - Logs error details with order ID for debugging
  - "Retry" button to recover without page refresh

- **Error State Management**
  - Local state for error boundaries
  - Global error tracking via Sentry
  - User-friendly error messages (no stack traces)

#### Performance Optimizations
- **No Changes Required** - Backend optimizations handle performance
- Future: Consider React.memo for order cards if re-renders become issue

### Backend Services

#### API Layer Improvements
- **Middleware Stack:**
  - `requireOutletId`: Validate outletId exists (replaces 50+ manual checks)
  - `asyncHandler`: Wrap routes to catch async errors automatically
  - `rateLimiter`: Global and per-endpoint rate limiting
  - `errorHandler`: Centralized error response formatting

- **Service Layer** (new directory: `backend/src/services/`)
  - `stations.ts`: `getStationIdByName()`, `getStationById()` - Consolidates 5+ duplicate queries
  - `cache.ts`: `getCached()`, `invalidateCache()` - Redis wrapper
  - `auditLog.ts`: `createAuditLog()` - Unified audit trail creation

- **Helper Layer** (new directory: `backend/src/helpers/`)
  - `validation.ts`: Common validation functions
  - `responses.ts`: Standard response formatters
  - `queries.ts`: Reusable query builders
  - `pagination.ts`: Cursor-based pagination logic

#### Database Optimizations
- **Query Consolidation:**
  - Replace N+1 pattern in order creation (lines 182-190 in orders.ts)
  - Batch fetch product stock info using `inArray()`
  - Single query for all order items instead of loop

- **Inventory Fix:**
  - Remove duplicate deduction loop (lines 152-215 in orders.ts)
  - Keep transaction-safe version only
  - Add integration test to verify single deduction

#### Real-time Communication
- **Socket.IO Improvements:**
  - Wrap `emitKdsEvent()` in try-catch
  - Log failures with outlet ID, event type, error details
  - CORS configuration using `ALLOWED_ORIGINS` environment variable
  - Credential-based authentication

### Infrastructure

#### Deployment Considerations
- **Backward Compatible:** All changes maintain existing API contracts
- **Feature Flags:** Not required (all changes are fixes/improvements, not new features)
- **Blue-Green Deployment:** Deploy to staging, test for 24 hours, then production
- **Rollback Plan:** Keep previous Docker image, revert if error rate >0.5%

#### Scaling Requirements
- **Phase 1-3:** No additional infrastructure (works on current Azure Functions)
- **Phase 4:** Requires Redis instance (~$10/month for managed Redis)
- **Horizontal Scaling:** Stateless design supports multi-instance deployment
- **Connection Pooling:** Configure Drizzle ORM pool size based on load

#### Monitoring and Observability
- **Health Check Endpoints:**
  - `GET /health` - Overall health (DB + Socket.IO)
  - `GET /health/live` - Kubernetes liveness probe
  - `GET /health/ready` - Kubernetes readiness probe

- **Error Tracking:**
  - Sentry SDK (backend + frontend)
  - Automatic error capture with context (user ID, outlet ID)
  - Alert rules: >10 errors/min = critical alert

- **Audit Trail:**
  - New table: `audit_logs` (user, action, entity, before/after state)
  - Log all KDS operations: bump, recall, status changes
  - 90-day retention policy

- **Metrics Dashboard:**
  - Order creation time (p50, p95, p99)
  - Error rate (%)
  - Inventory accuracy (%)
  - Cache hit rate (%)
  - KDS uptime (%)

## Implementation Strategy

### Development Phases

#### Phase 1: Critical Fixes (Week 1) - Deploy Immediately
**Priority:** P0 (Blockers)
**Goal:** Stop revenue loss, prevent crashes, fix security issues
**Deliverables:**
- Inventory double-deduction fixed
- Error boundaries prevent KDS crashes
- CORS configured properly
- Socket.IO errors logged
- outletId validation enforced

**Deployment:** Can deploy to production after Phase 1 with monitoring

#### Phase 2: Performance & Security (Week 2) - Deploy After Testing
**Priority:** P1 (High)
**Goal:** Improve performance, harden security, reduce code duplication
**Deliverables:**
- Order creation <500ms
- Rate limiting active
- No stack traces exposed
- Station lookup consolidated
- Night surcharge bug fixed

**Deployment:** Deploy to production after load testing

#### Phase 3: Code Quality (Week 3) - Deploy Gradually
**Priority:** P2 (Medium)
**Goal:** Improve maintainability, developer experience
**Deliverables:**
- Structured logging (Winston)
- TypeScript strict mode
- Code duplication <5%
- JSDoc documentation

**Deployment:** Low-risk changes, can deploy incrementally

#### Phase 4: Enterprise Features (Week 4) - Deploy with Staging Period
**Priority:** P2 (Medium)
**Goal:** Add observability, caching, compliance features
**Deliverables:**
- Health checks
- Sentry integration
- Pagination
- Redis caching
- Audit trail

**Deployment:** Requires Redis provisioning, test in staging for 48 hours

### Risk Mitigation

**Risk 1: Inventory Fix Breaks Existing Orders**
- Mitigation: Comprehensive integration tests before deploying
- Rollback: Feature flag to revert to old logic if issues detected
- Monitoring: Alert if inventory accuracy drops below 95%

**Risk 2: Performance Regression from Query Changes**
- Mitigation: Load testing with 100 concurrent orders
- Monitoring: Alert if p95 response time >1 second
- Rollback: Automatic rollback if error rate spikes

**Risk 3: Redis Unavailability**
- Mitigation: Graceful degradation (fallback to DB if Redis down)
- Monitoring: Alert on cache failures
- Redundancy: Redis with persistence + backup

**Risk 4: TypeScript Strict Mode Breaks Build**
- Mitigation: Gradual rollout, fix errors incrementally
- Rollback: Can disable strict mode temporarily
- Testing: Full regression test suite before enabling

### Testing Approach

#### Unit Tests (Target: 60% coverage)
- Inventory deduction logic
- Station lookup helpers
- Pagination logic
- Cache wrapper functions
- Validation utilities

#### Integration Tests
- Full order creation flow
- KDS order display workflow
- Socket.IO event emission
- Database transaction rollback

#### Performance Tests
- Order creation: <500ms for 95% of requests
- Load test: 100 concurrent orders without degradation
- Cache hit rate: >80%
- Health check: <100ms response time

#### Security Tests
- CORS configuration (unauthorized domains blocked)
- Rate limiting (429 errors after limit)
- Stack trace exposure (none in production)
- JWT validation (malformed tokens rejected)

#### E2E Tests
- POS order creation → KDS display → Bump → Complete
- Malformed order → Error boundary → Other orders visible
- Cache invalidation → Product update → Cache refreshed

## Task Breakdown Preview

**6 Major Tasks** (consolidated from 19 subtasks in PRD for efficiency):

### Task 1: Critical Bug Fixes & Stability
**Scope:** Fix all P0 blockers preventing production deployment
**Includes:**
- Fix inventory double-deduction bug (orders.ts lines 152-215)
- Add React Error Boundaries (KdsErrorBoundary component)
- Add Socket.IO error handling (try-catch in emitKdsEvent)
- Create outletId validation middleware (requireOutletId)
- Add integration tests for all critical paths

**Effort:** 10 hours
**Risk:** Medium (touching order creation logic)
**Acceptance Criteria:**
- Zero inventory discrepancies in 1000 test orders
- KDS survives 100 malformed orders without crashing
- All Socket.IO errors logged with context
- All routes validate outletId

---

### Task 2: Security Hardening
**Scope:** Fix security vulnerabilities and add rate limiting
**Includes:**
- Fix CORS configuration (allowed origins from env var)
- Add global rate limiting (express-rate-limit)
- Remove stack trace exposure (all error handlers)
- Security audit and penetration testing

**Effort:** 5 hours
**Risk:** Low (configuration changes only)
**Acceptance Criteria:**
- Unauthorized domains cannot connect to Socket.IO
- 429 errors returned when rate limit exceeded
- No stack traces in production error responses
- Security scan passes with no critical issues

---

### Task 3: Performance Optimization
**Scope:** Reduce order creation time from 2-5s to <500ms
**Includes:**
- Fix N+1 query problem (batch fetch product stock)
- Consolidate station lookup (create service layer)
- Fix night surcharge race condition
- Add performance monitoring and alerts

**Effort:** 7 hours
**Risk:** Medium (database query changes)
**Acceptance Criteria:**
- Order creation <500ms (p95)
- ≤2 database queries per order (down from 10+)
- Night surcharge consistent across time boundaries
- Load test: 100 concurrent orders without slowdown

---

### Task 4: Code Quality & Maintainability
**Scope:** Improve code quality and developer experience
**Includes:**
- Replace 116 console.error with Winston logging
- Fix TypeScript `any` types (enable strict mode)
- Extract duplicate code to helpers/services
- Add JSDoc documentation to all public functions
- Create reusable middleware (asyncHandler, errorHandler)

**Effort:** 18 hours
**Risk:** Low (non-breaking refactoring)
**Acceptance Criteria:**
- All logs structured as JSON
- TypeScript strict mode enabled, zero errors
- Code duplication reduced by 30%
- All exported functions have JSDoc comments

---

### Task 5: Observability & Monitoring
**Scope:** Add monitoring, error tracking, and health checks
**Includes:**
- Create health check endpoints (/health, /health/live, /health/ready)
- Integrate Sentry for error tracking (backend + frontend)
- Configure alert rules (>10 errors/min = critical)
- Add request ID tracking across logs

**Effort:** 7 hours
**Risk:** Low (additive features)
**Acceptance Criteria:**
- Health check responds in <100ms
- All errors appear in Sentry within 5 seconds
- Alerts fire for critical errors
- Request ID tracked across all logs

---

### Task 6: Data Layer & Compliance
**Scope:** Add pagination, caching, and audit trail
**Includes:**
- Implement cursor-based pagination (all list endpoints)
- Add Redis caching layer (products, stations, settings)
- Create audit_logs table and logging logic
- Add cache invalidation on updates
- Configure cache warming job

**Effort:** 21 hours
**Risk:** Medium (requires Redis setup)
**Acceptance Criteria:**
- Pagination works for 1000+ orders
- Cache hit rate >80%
- All KDS operations logged to audit trail
- Redis failover works gracefully

---

## Dependencies

### External Dependencies
1. **Redis Instance** (Required for Task 6)
   - Managed Redis (~$10/month) or self-hosted
   - Status: Not yet provisioned
   - Owner: DevOps team
   - Blocking: Task 6 only

2. **Sentry Account** (Required for Task 5)
   - Free tier sufficient (5k events/month)
   - Status: Need to create account
   - Owner: Development team
   - Blocking: Task 5 only

3. **Staging Environment** (Required for all tasks)
   - For testing before production deployment
   - Status: Not yet configured
   - Owner: DevOps team
   - Blocking: Production deployment

### Internal Dependencies
1. **Task 1 must complete before production deployment**
   - All other tasks can wait, but Task 1 is critical
   - Cannot deploy to production with active bugs

2. **Task 3 should complete before Task 6**
   - Caching (Task 6) depends on optimized queries (Task 3)
   - Not a hard blocker, but order matters for performance gains

3. **Task 4 can run in parallel with all others**
   - Code quality improvements are non-blocking
   - Can be deployed incrementally

### Library Dependencies
New dependencies to install:
```json
{
  "dependencies": {
    "express-rate-limit": "^6.10.0",
    "winston": "^3.11.0",
    "@sentry/node": "^7.91.0",
    "@sentry/react": "^7.91.0",
    "ioredis": "^5.3.2"
  },
  "devDependencies": {
    "@types/express-rate-limit": "^6.0.0",
    "@types/ioredis": "^5.0.0"
  }
}
```

## Success Criteria (Technical)

### Performance Benchmarks
- **Order Creation Time:** <500ms (p95) - Currently 2-5s
- **API Response Time:** <200ms (p95) - Currently variable
- **Database Queries per Order:** ≤2 - Currently 10+
- **KDS Display Update Latency:** <100ms - Currently acceptable
- **Frontend Initial Load:** <2s - Currently acceptable

### Quality Gates
- **Test Coverage:** >60% - Currently 0%
- **TypeScript Errors:** 0 (strict mode) - Currently ~20 with any types
- **Code Duplication:** <5% - Currently ~30%
- **Security Scan:** Pass (no critical issues) - Currently fails (CORS, stack traces)
- **Load Test:** 100 concurrent orders - Currently untested

### Acceptance Criteria

#### Phase 1 (Critical Fixes)
- ✅ Inventory accuracy: 99%+ (1000 orders tested)
- ✅ KDS crash rate: 0 in 48 hours
- ✅ Socket.IO errors: 100% logged
- ✅ Security scan: CORS configured correctly

#### Phase 2 (Performance & Security)
- ✅ Order creation: <500ms (p95)
- ✅ Rate limiting: Active on all endpoints
- ✅ Stack traces: None exposed in production
- ✅ Code duplication: Reduced 20%+

#### Phase 3 (Code Quality)
- ✅ Structured logging: 100% (0 console.error)
- ✅ TypeScript strict: Enabled, 0 errors
- ✅ Documentation: All public functions have JSDoc

#### Phase 4 (Enterprise)
- ✅ Health checks: <100ms response time
- ✅ Error tracking: 100% errors in Sentry
- ✅ Cache hit rate: >80%
- ✅ Audit trail: All KDS operations logged

### Business Metrics (Post-Implementation)
- **Revenue Loss Prevented:** ₹50,000+/month
- **KDS Uptime:** 99.9% (43 min downtime/month max)
- **Support Tickets:** 70% reduction
- **Incident Response Time:** 90% faster (30min → 3min)
- **Customer Satisfaction:** Measurable improvement in order accuracy

## Estimated Effort

### Overall Timeline
**Total Duration:** 4 weeks
**Total Effort:** 68 hours (consolidated to 6 tasks)
**Team Size:** 2 developers working in parallel

### Task Breakdown by Effort
1. **Task 1: Critical Fixes** - 10 hours (Week 1)
2. **Task 2: Security** - 5 hours (Week 1-2)
3. **Task 3: Performance** - 7 hours (Week 2)
4. **Task 4: Code Quality** - 18 hours (Week 3)
5. **Task 5: Observability** - 7 hours (Week 3-4)
6. **Task 6: Data Layer** - 21 hours (Week 4)

### Resource Requirements
- **Backend Developer:** 50 hours (Tasks 1-6)
- **Frontend Developer:** 18 hours (Task 1, 4, 5)
- **DevOps Engineer:** 10 hours (Redis setup, deployment, monitoring)
- **QA Engineer:** 20 hours (Testing all phases)

### Critical Path
1. **Week 1:** Task 1 (Critical Fixes) - **MUST COMPLETE**
   - Blocks production deployment
   - Cannot proceed without fixing inventory bug

2. **Week 2:** Task 3 (Performance) - **SHOULD COMPLETE**
   - Improves user experience significantly
   - Required before Task 6 (caching)

3. **Week 3:** Task 4 (Code Quality) - **CAN BE PARALLEL**
   - Non-blocking, improves maintainability
   - Can run alongside other tasks

4. **Week 4:** Task 6 (Data Layer) - **REQUIRES REDIS**
   - Depends on infrastructure provisioning
   - Can be delayed if Redis not ready

### Deployment Windows
- **After Week 1:** Can deploy to production (critical fixes)
- **After Week 2:** Should deploy to production (performance gains)
- **After Week 3:** Optional deployment (code quality)
- **After Week 4:** Deploy final version (full feature set)

### Contingency
- **Buffer:** 10% (7 hours) for unexpected issues
- **Focus on Week 1:** If timeline slips, prioritize Task 1 completion
- **Deferrable:** Tasks 5-6 can be moved to Phase 2 if needed

---

## Notes

### Simplification Opportunities Identified
1. **Consolidated 19 subtasks → 6 major tasks**
   - Grouped related work for efficiency
   - Reduced overhead of task switching

2. **Leverage Existing Infrastructure**
   - No database schema changes (except audit_logs)
   - Use existing Socket.IO implementation
   - Build on current Express middleware stack

3. **Incremental Deployment**
   - Each task can deploy independently
   - No big-bang release required
   - Rollback plan for each phase

4. **Reuse Patterns**
   - Single outletId validation middleware (replaces 50+ checks)
   - Single station lookup service (replaces 5+ duplicate queries)
   - Single error handler middleware (replaces 116 console.error)

### Risk Mitigation Summary
- All critical bugs fixed in Week 1 (minimal risk)
- Performance testing before each deployment
- Gradual rollout with monitoring
- Automated rollback if error rate spikes
- Feature flags available if needed (not required)

### Success Probability
- **High Confidence (90%):** Tasks 1-2 (critical fixes, security)
- **Medium-High (80%):** Tasks 3-5 (performance, code quality, observability)
- **Medium (70%):** Task 6 (data layer - depends on Redis availability)

**Overall Epic Success Probability:** 85%

## Tasks Created

- [x] #12 - Critical Bug Fixes & Stability (parallel: false)
- [ ] #13 - Security Hardening (parallel: true)
- [ ] #14 - Performance Optimization (parallel: true)
- [ ] #15 - Code Quality & Maintainability (parallel: true)
- [ ] #16 - Observability & Monitoring (parallel: true)
- [ ] #17 - Data Layer & Compliance (parallel: false)

**Total tasks:** 6
**Parallel tasks:** 4 (Tasks #13, #14, #15, #16 can run concurrently)
**Sequential tasks:** 2 (Tasks #12 and #17 must run in order)
**Estimated total effort:** 68 hours

**Dependencies:**
- Task #12: No dependencies (start immediately) - **CRITICAL**
- Task #13: No dependencies (can run with Task #12)
- Task #14: No dependencies (can run with Task #12, coordinate on orders.ts)
- Task #15: No dependencies (can run anytime)
- Task #16: Depends on Task #15 (for request ID tracking)
- Task #17: Depends on Task #14 (for optimized queries before caching)

**Critical Path:**
1. Week 1: Task #12 (10h) - MUST complete for production
2. Week 2: Task #14 (7h) - Should complete before Task #17
3. Week 4: Task #17 (21h) - Depends on Task #14 + Redis infrastructure

**Parallelization Strategy:**
- Week 1: Run Tasks #12 & #13 in parallel (2 developers)
- Week 2: Run Tasks #13 & #14 in parallel (coordinate on orders.ts)
- Week 3: Run Tasks #15 & #16 in parallel
- Week 4: Run Task #17 (requires Redis setup first)

