# KDS System - Action Plan to Fix Critical Issues

## 🎯 Goal: Make System Production-Ready

---

## PHASE 1: CRITICAL FIXES (Week 1) - Cannot Deploy Without These

### 1. Fix Inventory Double-Deduction Bug ⏱️ 2 hours
**File:** `backend/src/routes/orders.ts` (Lines 152-215)
**Action:** Remove duplicate inventory deduction loop
**Test:** Create order with 2 items, verify inventory deducted only once

### 2. Add Error Boundaries to KDS UI ⏱️ 3 hours
**Files:** `apps/web_dashboard/app/components/kds/*`
**Action:**
- Create `KdsErrorBoundary.tsx` component
- Wrap `KdsTvLayout`, `KdsOrderCard`, `KdsItemRow`
**Test:** Send malformed order data, verify UI shows error instead of crashing

### 3. Fix CORS Security Issue ⏱️ 1 hour
**File:** `backend/src/services/socketio.ts`
**Action:**
- Add `ALLOWED_ORIGINS` to `.env`
- Update CORS config to use environment variable
**Test:** Try connecting from unauthorized domain, verify it's blocked

### 4. Add Socket.IO Error Handling ⏱️ 2 hours
**File:** `backend/src/services/socketio.ts`
**Action:**
- Wrap `emitKdsEvent()` in try-catch
- Log failures
- Add error monitoring
**Test:** Stop Socket.IO server, create order, verify error logged

### 5. Add outletId Validation Middleware ⏱️ 2 hours
**Action:**
- Create `backend/src/middleware/requireOutletId.ts`
- Apply to all routes
- Remove 50+ manual checks
**Test:** Send request without outletId, verify 400 error

**Total Week 1:** ~10 hours

---

## PHASE 2: HIGH PRIORITY (Week 2) - Improves Stability

### 6. Consolidate Station Lookup ⏱️ 3 hours
**Action:**
- Create `backend/src/services/stations.ts`
- Extract `getStationIdByName()` helper
- Replace 5+ duplicate queries
**Impact:** DRY code, easier maintenance

### 7. Fix Night Surcharge Race Condition ⏱️ 2 hours
**File:** `backend/src/routes/orders.ts`
**Action:**
- Calculate surcharge using order creation timestamp, not request time
**Test:** Create order at 5:59 AM, verify surcharge is consistent

### 8. Optimize Product Stock Queries (Fix N+1) ⏱️ 4 hours
**File:** `backend/src/routes/orders.ts`
**Action:**
- Batch fetch all product stock info in single query
- Use `inArray()` instead of loop
**Test:** Create order with 10 items, verify only 1-2 queries executed

### 9. Add Global Rate Limiting ⏱️ 3 hours
**Action:**
- Install `express-rate-limit`
- Apply to all routes
- Configure per-endpoint limits
**Test:** Send 100 requests in 1 second, verify rate limit kicks in

### 10. Remove Stack Trace Exposure ⏱️ 1 hour
**File:** `backend/src/routes/inventory.ts` and others
**Action:**
- Find all instances of `error.stack` in responses
- Remove or conditionally show only in dev
**Test:** Trigger error, verify response doesn't contain stack trace

**Total Week 2:** ~13 hours

---

## PHASE 3: CODE QUALITY (Week 3) - Makes Debugging Easier

### 11. Implement Structured Logging ⏱️ 6 hours
**Action:**
- Install Winston or Pino
- Create `backend/src/utils/logger.ts`
- Replace all 116 `console.error` calls
- Add log levels (info, warn, error)
**Test:** Verify logs are structured JSON

### 12. Fix TypeScript `any` Types ⏱️ 4 hours
**Files:** Multiple (6+ instances)
**Action:**
- Replace `any` with proper types
- Use `SQL<unknown>` for Drizzle conditions
- Use specific types for update objects
**Test:** TypeScript compilation with strict mode

### 13. Extract Duplicate Code to Helpers ⏱️ 5 hours
**Action:**
- Create `backend/src/helpers/` folder
- Extract common patterns (error handling, validation)
- Create query builders
**Impact:** Reduces codebase by ~30%

### 14. Add JSDoc Comments ⏱️ 3 hours
**Action:**
- Document all public functions
- Add parameter descriptions
- Add return type descriptions
**Impact:** Better IDE autocomplete, easier onboarding

**Total Week 3:** ~18 hours

---

## PHASE 4: ENTERPRISE FEATURES (Week 4) - Production Monitoring

### 15. Health Check Endpoints ⏱️ 3 hours
**Action:**
- Create `/health` endpoint
- Check database connection
- Check Socket.IO status
- Return JSON status report
**Test:** Call endpoint, verify all services reported

### 16. Error Tracking (Sentry) ⏱️ 4 hours
**Action:**
- Install Sentry SDK
- Configure for backend and frontend
- Set up error grouping
- Configure alerts
**Test:** Trigger error, verify it appears in Sentry

### 17. Implement Pagination ⏱️ 6 hours
**Action:**
- Add cursor-based pagination to all list endpoints
- Update frontend to load more on scroll
- Add page size limits
**Test:** Fetch 1000 orders in chunks of 50

### 18. Add Redis Caching ⏱️ 8 hours
**Action:**
- Set up Redis instance
- Cache product lists
- Cache station assignments
- Cache outlet settings
- Add cache invalidation on updates
**Test:** Verify cache hit rates

### 19. Create Audit Trail ⏱️ 6 hours
**Action:**
- Create `audit_logs` table
- Log all KDS operations (bump, recall, status change)
- Include user ID, timestamp, action
**Test:** Bump order, verify audit log created

**Total Week 4:** ~27 hours

---

## OPTIONAL: MISSING FEATURES (Backlog)

### Order Cancellation Flow ⏱️ 4 hours
- Add `POST /api/kds/orders/:id/cancel` endpoint
- Emit `ORDER_CANCEL` Socket.IO event
- Add "Cancel" button to KDS UI
- Update order status to 'cancelled'

### Configurable Recall Window ⏱️ 2 hours
- Add `recall_window_minutes` to outlet settings
- Update recall logic to use setting
- Add UI to configure per outlet

### Station Admin UI ⏱️ 6 hours
- Create station management page
- Add create/edit/delete station forms
- Show product assignments per station

### KDS Audio Alerts ⏱️ 4 hours
- Add sound files (new order, urgent, ready)
- Implement sound playback on events
- Add volume controls

---

## TESTING STRATEGY

### Unit Tests (Add Gradually)
- Start with critical functions (inventory deduction, order creation)
- Aim for 60% coverage by end of Week 4
- Use Jest for backend, React Testing Library for frontend

### Integration Tests
- Test full order workflow (POS → Backend → KDS)
- Test Socket.IO events end-to-end
- Test database transactions

### E2E Tests
- Use Playwright or Cypress
- Test user flows (login → create order → view on KDS → bump)
- Run before each deployment

---

## DEPLOYMENT CHECKLIST

Before going to production:
- [ ] All Phase 1 critical fixes completed
- [ ] Health check endpoint working
- [ ] Error tracking configured
- [ ] CORS properly configured
- [ ] JWT secret changed from dev default
- [ ] Rate limiting enabled
- [ ] Database backups configured
- [ ] Monitoring dashboards set up
- [ ] Load testing completed (100 concurrent orders)
- [ ] Failover plan documented

---

## ESTIMATED TIMELINE

| Phase | Duration | Status |
|-------|----------|--------|
| Phase 1: Critical Fixes | 1 week | ⏳ Not started |
| Phase 2: High Priority | 1 week | ⏳ Not started |
| Phase 3: Code Quality | 1 week | ⏳ Not started |
| Phase 4: Enterprise | 1 week | ⏳ Not started |
| **Total** | **4 weeks** | |

**Team:** 2 developers working full-time
**After Phase 1:** System can be deployed (with monitoring)
**After Phase 4:** Production-ready, enterprise-grade

---

## SUCCESS METRICS

### Performance
- Order creation: <500ms (currently 2-5s)
- KDS display update: <100ms (real-time)
- Database queries per order: <5 (currently 10+)

### Reliability
- KDS uptime: 99.9%
- Error rate: <0.1%
- Zero inventory discrepancies

### Code Quality
- Test coverage: >60%
- TypeScript strict mode: enabled
- Zero console.log in production
- All errors logged to monitoring system

---

## NEXT IMMEDIATE ACTION

1. ✅ Run seed script in Supabase (already fixed)
2. ✅ Test authentication (next step)
3. 🔧 Start Phase 1, Fix #1: Inventory double-deduction
4. 🔧 Start Phase 1, Fix #2: Add error boundaries

**Ready to proceed?** Let me know if you want me to start with Phase 1 fixes!
