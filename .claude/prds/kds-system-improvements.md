---
name: kds-system-improvements
description: Comprehensive system improvements to make KDS production-ready - fixing critical bugs, security issues, performance problems, and adding enterprise features
status: backlog
created: 2026-02-11T10:01:24Z
---

# PRD: KDS System Improvements - Production Readiness

## Executive Summary

The Kitchen Display System (KDS) currently has core functionality working but suffers from 5 critical bugs, 10 high-priority issues, and lacks enterprise-grade features necessary for production deployment. This PRD outlines a 4-phase improvement plan to transform the system from "functional but unstable" to "production-ready and enterprise-grade."

**Business Impact:**
- **Current State:** ₹50,000+ monthly loss from inventory bug, 2-3 daily KDS crashes, security vulnerabilities
- **Target State:** 99.9% uptime, <0.1% error rate, zero inventory discrepancies, enterprise-grade security
- **Timeline:** 4 weeks (68 hours total) with 2 developers
- **ROI:** Elimination of revenue loss, improved customer satisfaction, reduced support tickets

---

## Problem Statement

### What Problem Are We Solving?

The KDS system audit revealed critical issues preventing production deployment:

1. **Revenue Loss:** Inventory double-deduction bug causes ₹50,000+ monthly loss
2. **System Instability:** Missing error boundaries cause 2-3 KDS crashes daily (15-30 min downtime each)
3. **Security Vulnerabilities:** CORS misconfiguration allows competitor monitoring, stack traces exposed
4. **Poor Performance:** Order creation takes 2-5 seconds (should be <500ms), N+1 query problems
5. **No Observability:** 116 console.error calls, no structured logging, no monitoring
6. **Code Quality Issues:** Massive duplication, TypeScript `any` types, no error handling patterns

### Why Is This Important Now?

- **Cannot deploy to production** with current critical bugs
- **Revenue bleeding** from inventory discrepancies
- **Customer complaints** increasing due to KDS crashes
- **Security risk** of data exposure and competitor spying
- **Technical debt** accumulating rapidly without refactoring

---

## User Stories

### Primary Personas

1. **Restaurant Owner/Manager**
   - Needs reliable system to avoid revenue loss
   - Requires audit trail for compliance
   - Wants performance metrics and monitoring

2. **Kitchen Staff**
   - Needs stable KDS display that never crashes
   - Requires real-time order updates without delays
   - Wants clear error messages when issues occur

3. **DevOps Engineer**
   - Needs health check endpoints for monitoring
   - Requires structured logs for debugging
   - Wants error tracking integration (Sentry)

4. **Developer (Current & Future)**
   - Needs clean, maintainable code
   - Requires proper error handling patterns
   - Wants comprehensive documentation

### Detailed User Journeys

#### Journey 1: Kitchen Staff - Order Processing
**Current State (Broken):**
1. Staff opens KDS display
2. Malformed order arrives → **Entire screen crashes**
3. Staff loses visibility of all orders
4. Must refresh page, losing context
5. Orders get delayed, customers wait

**Target State (Fixed):**
1. Staff opens KDS display
2. Malformed order arrives → **Error boundary shows "Error loading order #123"**
3. Other orders remain visible and functional
4. Staff reports issue number to manager
5. System automatically logs error to Sentry
6. Orders continue flowing normally

#### Journey 2: Manager - Investigating Inventory Discrepancy
**Current State (Broken):**
1. Manager notices inventory is -50 burger buns (impossible)
2. Checks order history
3. Cannot determine cause (no audit trail)
4. Manual count shows 50 buns actually exist
5. Must manually adjust inventory in system

**Target State (Fixed):**
1. Manager notices inventory discrepancy alert
2. Checks audit trail showing double-deduction bug
3. System automatically corrects inventory based on actual orders
4. Root cause identified in logs with exact order ID
5. Inventory accuracy maintained at 99%+

#### Journey 3: DevOps - Production Incident Response
**Current State (Broken):**
1. Customer reports "KDS not showing orders"
2. DevOps checks server → Server is running (200 OK)
3. Checks database → Database is healthy
4. Checks logs → Only `console.error` scattered everywhere
5. Cannot determine if Socket.IO failed, order creation failed, or display crashed
6. Takes 30+ minutes to diagnose

**Target State (Fixed):**
1. Sentry alerts: "Socket.IO emit failed - 5 occurrences"
2. DevOps opens structured logs, filters by error
3. Sees exact stack trace, order ID, outlet ID
4. Identifies root cause in 2 minutes
5. Fixes issue, verifies via health check endpoint
6. Total downtime: <5 minutes

---

## Requirements

### Functional Requirements

#### Phase 1: Critical Bug Fixes (Week 1)

**FR-1.1: Fix Inventory Double-Deduction**
- **Description:** Prevent inventory from being deducted twice per order
- **Acceptance Criteria:**
  - Single deduction loop in order creation
  - Integration test verifies inventory deducted exactly once
  - Existing orders unaffected (backward compatible)
- **Priority:** P0 (Blocker)
- **Effort:** 2 hours

**FR-1.2: Add Error Boundaries to KDS Components**
- **Description:** Prevent single order from crashing entire KDS display
- **Acceptance Criteria:**
  - `KdsErrorBoundary` component wraps all major KDS components
  - Malformed order shows error message, other orders visible
  - Error logged with order ID and error details
  - User can dismiss error or reload component
- **Priority:** P0 (Blocker)
- **Effort:** 3 hours

**FR-1.3: Fix CORS Security Configuration**
- **Description:** Restrict Socket.IO connections to authorized origins
- **Acceptance Criteria:**
  - `ALLOWED_ORIGINS` environment variable configured
  - Unauthorized domains cannot connect to Socket.IO
  - Authorized domains (localhost:3000, production URL) can connect
  - CORS headers properly set with credentials
- **Priority:** P0 (Security)
- **Effort:** 1 hour

**FR-1.4: Add Socket.IO Error Handling**
- **Description:** Detect and log Socket.IO event emission failures
- **Acceptance Criteria:**
  - `emitKdsEvent()` wrapped in try-catch
  - Failures logged with outlet ID, event type, error details
  - Monitoring alert triggered on repeated failures
  - Fallback mechanism to retry failed events
- **Priority:** P0 (Blocker)
- **Effort:** 2 hours

**FR-1.5: Add outletId Validation Middleware**
- **Description:** Prevent undefined outletId from corrupting database
- **Acceptance Criteria:**
  - `requireOutletId` middleware created
  - Applied to all routes requiring outletId
  - Returns 400 error if outletId missing
  - 50+ manual checks replaced with middleware
- **Priority:** P0 (Data Integrity)
- **Effort:** 2 hours

---

#### Phase 2: High Priority Fixes (Week 2)

**FR-2.1: Consolidate Station Lookup Logic**
- **Description:** Extract repeated station lookup into reusable service
- **Acceptance Criteria:**
  - `getStationIdByName()` helper function created
  - 5+ duplicate queries replaced with single function
  - Same query results, improved maintainability
  - Unit tests for station lookup
- **Priority:** P1 (Code Quality)
- **Effort:** 3 hours

**FR-2.2: Fix Night Surcharge Race Condition**
- **Description:** Calculate surcharge at order creation time, not request time
- **Acceptance Criteria:**
  - Surcharge calculated using order creation timestamp
  - Order at 5:59 AM consistently charged/not charged
  - Test cases for boundary conditions (5:59:59, 6:00:01)
- **Priority:** P1 (Business Logic)
- **Effort:** 2 hours

**FR-2.3: Optimize Product Stock Queries (Fix N+1)**
- **Description:** Batch fetch product stock information in single query
- **Acceptance Criteria:**
  - Single query fetches all product stock info for order
  - Order with 10 items executes ≤2 database queries
  - Performance: Order creation <500ms (down from 2-5s)
  - Load test: 100 concurrent orders without slowdown
- **Priority:** P1 (Performance)
- **Effort:** 4 hours

**FR-2.4: Add Global Rate Limiting**
- **Description:** Prevent DoS attacks on all endpoints
- **Acceptance Criteria:**
  - `express-rate-limit` configured globally
  - Per-endpoint limits configured (100 req/min default)
  - Auth endpoints: 5 req/min
  - Order creation: 20 req/min
  - 429 error returned when limit exceeded
- **Priority:** P1 (Security)
- **Effort:** 3 hours

**FR-2.5: Remove Stack Trace Exposure**
- **Description:** Prevent internal error details from leaking to clients
- **Acceptance Criteria:**
  - No `error.stack` in production responses
  - Generic error messages in production
  - Detailed errors only in development mode
  - Security audit passes
- **Priority:** P1 (Security)
- **Effort:** 1 hour

---

#### Phase 3: Code Quality Improvements (Week 3)

**FR-3.1: Implement Structured Logging**
- **Description:** Replace console.error with proper logging framework
- **Acceptance Criteria:**
  - Winston or Pino installed and configured
  - All 116 console.error replaced
  - Log levels: info, warn, error, debug
  - JSON-formatted logs for parsing
  - Request ID tracking across logs
- **Priority:** P2 (Observability)
- **Effort:** 6 hours

**FR-3.2: Fix TypeScript `any` Types**
- **Description:** Restore type safety by removing `any` types
- **Acceptance Criteria:**
  - All 6+ `any` types replaced with proper types
  - TypeScript strict mode enabled
  - No type errors in compilation
  - IDE autocomplete works correctly
- **Priority:** P2 (Code Quality)
- **Effort:** 4 hours

**FR-3.3: Extract Duplicate Code to Helpers**
- **Description:** Reduce codebase size by consolidating duplicated logic
- **Acceptance Criteria:**
  - Common patterns extracted to helper functions
  - Error handling middleware created
  - Query builders for common queries
  - Codebase reduced by ~30%
  - Code coverage maintained or improved
- **Priority:** P2 (Maintainability)
- **Effort:** 5 hours

**FR-3.4: Add JSDoc Documentation**
- **Description:** Document all public functions for better developer experience
- **Acceptance Criteria:**
  - All exported functions have JSDoc comments
  - Parameter types and descriptions included
  - Return types documented
  - Usage examples for complex functions
  - IDE shows helpful autocomplete
- **Priority:** P2 (Developer Experience)
- **Effort:** 3 hours

---

#### Phase 4: Enterprise Features (Week 4)

**FR-4.1: Health Check Endpoints**
- **Description:** Enable monitoring of service health
- **Acceptance Criteria:**
  - `GET /health` endpoint returns JSON status
  - Database connection health checked
  - Socket.IO status checked
  - Response time: <100ms
  - Status codes: 200 (healthy), 503 (unhealthy)
- **Priority:** P2 (Operations)
- **Effort:** 3 hours

**FR-4.2: Error Tracking Integration (Sentry)**
- **Description:** Automated error reporting and monitoring
- **Acceptance Criteria:**
  - Sentry SDK installed (backend + frontend)
  - All errors automatically captured
  - Error grouping configured
  - User context included (outlet ID, user ID)
  - Alert rules configured for critical errors
- **Priority:** P2 (Observability)
- **Effort:** 4 hours

**FR-4.3: Implement Pagination**
- **Description:** Scale list endpoints beyond 100 items
- **Acceptance Criteria:**
  - Cursor-based pagination on all list endpoints
  - Page size configurable (default 50, max 100)
  - Frontend "load more" functionality
  - Test: Fetch 1000 orders in chunks
- **Priority:** P2 (Scalability)
- **Effort:** 6 hours

**FR-4.4: Add Redis Caching Layer**
- **Description:** Reduce database load for frequently accessed data
- **Acceptance Criteria:**
  - Redis instance configured
  - Product lists cached (TTL: 1 hour)
  - Station assignments cached (TTL: 1 hour)
  - Outlet settings cached (TTL: 5 minutes)
  - Cache invalidation on updates
  - Cache hit rate >80%
- **Priority:** P2 (Performance)
- **Effort:** 8 hours

**FR-4.5: Create Audit Trail**
- **Description:** Log all KDS operations for compliance
- **Acceptance Criteria:**
  - `audit_logs` table created
  - All bumps, recalls, status changes logged
  - User ID, timestamp, action, before/after state captured
  - Audit log API endpoint for querying
  - Retention policy: 90 days
- **Priority:** P2 (Compliance)
- **Effort:** 6 hours

---

### Non-Functional Requirements

#### Performance
- **NFR-1:** Order creation completes in <500ms (p95)
- **NFR-2:** KDS display updates within 100ms of event emission
- **NFR-3:** Database queries per order: ≤5
- **NFR-4:** API response time: <200ms (p95)
- **NFR-5:** Frontend initial load: <2 seconds

#### Reliability
- **NFR-6:** System uptime: 99.9% (43 min downtime/month max)
- **NFR-7:** Error rate: <0.1% of all requests
- **NFR-8:** Zero data corruption incidents
- **NFR-9:** Inventory accuracy: 99%+

#### Security
- **NFR-10:** No stack traces exposed to clients
- **NFR-11:** CORS properly configured for production
- **NFR-12:** JWT secrets rotated quarterly
- **NFR-13:** Rate limiting prevents DoS attacks
- **NFR-14:** All sensitive data encrypted at rest

#### Maintainability
- **NFR-15:** Test coverage: >60%
- **NFR-16:** Zero TypeScript compilation errors
- **NFR-17:** Code duplication: <5%
- **NFR-18:** All public functions documented
- **NFR-19:** Structured logging throughout

#### Scalability
- **NFR-20:** Support 1000 concurrent orders without degradation
- **NFR-21:** Database connection pooling configured
- **NFR-22:** Horizontal scaling supported (stateless design)
- **NFR-23:** Pagination on all list endpoints

---

## Success Criteria

### Measurable Outcomes

#### Week 1 Success Criteria (Phase 1)
- ✅ Zero inventory discrepancies in 1000 test orders
- ✅ KDS display survives 100 malformed orders without crashing
- ✅ Unauthorized Socket.IO connections blocked (verified with security scan)
- ✅ Socket.IO errors logged and alerting configured
- ✅ All routes return 400 for missing outletId

#### Week 2 Success Criteria (Phase 2)
- ✅ Station lookup code reduced from 5 instances to 1
- ✅ Night surcharge consistent across time boundaries (100% test pass rate)
- ✅ Order creation time: <500ms for 95% of orders
- ✅ Rate limiting active: 429 errors returned after limit exceeded
- ✅ Zero stack traces in production error responses

#### Week 3 Success Criteria (Phase 3)
- ✅ All 116 console.error replaced with structured logging
- ✅ TypeScript strict mode enabled, zero errors
- ✅ Codebase size reduced by 30%
- ✅ All exported functions have JSDoc documentation

#### Week 4 Success Criteria (Phase 4)
- ✅ Health check endpoint returns <100ms
- ✅ All errors appear in Sentry within 5 seconds
- ✅ 1000 orders paginated successfully
- ✅ Cache hit rate >80%
- ✅ All KDS operations logged to audit trail

### Key Metrics and KPIs

**Pre-Implementation (Baseline):**
- Inventory accuracy: 85%
- KDS crash rate: 2-3/day
- Order creation time: 2-5 seconds
- Error visibility: 0% (only console.error)
- Code duplication: ~30%
- Test coverage: 0%

**Post-Implementation (Target):**
- Inventory accuracy: 99%+
- KDS crash rate: <1/month
- Order creation time: <500ms
- Error visibility: 100% (Sentry integration)
- Code duplication: <5%
- Test coverage: >60%

**ROI Metrics:**
- Revenue loss prevented: ₹50,000+/month
- Support tickets reduced: 70%
- Developer onboarding time: 50% faster
- Incident response time: 90% faster (30 min → 3 min)

---

## Technical Implementation Details

### Phase 1: Critical Fixes

#### Task 1.1: Fix Inventory Double-Deduction
**Files:** `backend/src/routes/orders.ts`
**Changes:**
1. Analyze lines 152-215 to identify duplicate deduction loops
2. Remove redundant loop (keep the transaction-safe version)
3. Add integration test: create order, verify inventory deducted once
4. Add logging around inventory deduction for debugging

**Validation:**
```typescript
// Test case
it('should deduct inventory exactly once per order', async () => {
  const initialStock = await getStock('burger-bun');
  await createOrder([{ productId: 'burger', quantity: 2 }]);
  const finalStock = await getStock('burger-bun');
  expect(initialStock - finalStock).toBe(2); // Not 4
});
```

#### Task 1.2: Add Error Boundaries
**Files:** `apps/web_dashboard/app/components/kds/KdsErrorBoundary.tsx` (new)
**Implementation:**
```typescript
import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class KdsErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('KDS Error Boundary caught:', error, errorInfo);
    // Send to Sentry when integrated
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="p-4 bg-red-100 text-red-800 rounded">
          <h3>Error Loading Order</h3>
          <p>{this.state.error?.message}</p>
          <button onClick={() => this.setState({ hasError: false })}>
            Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
```

**Usage:**
```typescript
// Wrap KDS components
<KdsErrorBoundary>
  <KdsTvLayout orders={orders} />
</KdsErrorBoundary>
```

#### Task 1.3: Fix CORS Configuration
**Files:** `backend/src/services/socketio.ts`, `backend/.env`
**Changes:**
1. Add to `.env`:
   ```env
   ALLOWED_ORIGINS=http://localhost:3000,https://yourdomain.com
   ```
2. Update Socket.IO config:
   ```typescript
   cors: {
     origin: process.env.ALLOWED_ORIGINS?.split(',') || [],
     methods: ['GET', 'POST'],
     credentials: true,
   }
   ```

#### Task 1.4: Add Socket.IO Error Handling
**Files:** `backend/src/services/socketio.ts`
**Changes:**
```typescript
export function emitKdsEvent(
  outletId: string,
  station: string | null,
  eventType: KdsEventType,
  payload: unknown
): void {
  try {
    const server = getIO();
    const room = station
      ? `outlet:${outletId}:station:${station}`
      : `outlet:${outletId}:all`;

    server.to(room).emit(eventType, payload);

    logger.info('KDS event emitted', {
      outletId,
      station,
      eventType,
      room,
    });
  } catch (error) {
    logger.error('Failed to emit KDS event', {
      error: error instanceof Error ? error.message : 'Unknown error',
      outletId,
      station,
      eventType,
    });
    // TODO: Add retry logic or dead letter queue
  }
}
```

#### Task 1.5: Add outletId Validation Middleware
**Files:** `backend/src/middleware/requireOutletId.ts` (new)
**Implementation:**
```typescript
import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './expressAuth';

export function requireOutletId(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user?.outletId) {
    res.status(400).json({
      error: 'outletId required',
      message: 'Request must include valid outletId from authenticated user',
    });
    return;
  }
  next();
}
```

**Usage in routes:**
```typescript
import { requireOutletId } from '../middleware/requireOutletId';

router.get('/api/kds/orders',
  authenticate(['admin', 'captain']),
  requireOutletId, // Add this
  async (req, res) => {
    const outletId = req.user!.outletId; // Now guaranteed
    // ...
  }
);
```

---

### Phase 2: High Priority Fixes

#### Task 2.1: Consolidate Station Lookup
**Files:** `backend/src/services/stations.ts` (new)
**Implementation:**
```typescript
import { db } from '../database/db';
import { kitchenStations } from '../database/schema';
import { eq, and } from 'drizzle-orm';

export async function getStationIdByName(
  outletId: string,
  stationName: string
): Promise<string | null> {
  const [station] = await db
    .select({ id: kitchenStations.id })
    .from(kitchenStations)
    .where(
      and(
        eq(kitchenStations.outletId, outletId),
        eq(kitchenStations.name, stationName)
      )
    )
    .limit(1);

  return station?.id || null;
}

export async function getStationById(
  outletId: string,
  stationId: string
): Promise<typeof kitchenStations.$inferSelect | null> {
  const [station] = await db
    .select()
    .from(kitchenStations)
    .where(
      and(
        eq(kitchenStations.outletId, outletId),
        eq(kitchenStations.id, stationId)
      )
    )
    .limit(1);

  return station || null;
}
```

**Replace 5+ instances in `kds.ts`:**
```typescript
// OLD (repeated 5+ times):
const [station] = await db
  .select({ id: kitchenStations.id })
  .from(kitchenStations)
  .where(and(
    eq(kitchenStations.outletId, outletId),
    eq(kitchenStations.name, stationFilter)
  ))
  .limit(1);

// NEW (single line):
const stationId = await getStationIdByName(outletId, stationFilter);
```

#### Task 2.2: Fix Night Surcharge Race Condition
**Files:** `backend/src/routes/orders.ts`
**Current Bug:**
```typescript
// Line 30-32 - Uses request time
const now = new Date();
const hour = now.getHours();
const isNightTime = hour >= 0 && hour < 6;
```

**Fix:**
```typescript
// Use order creation timestamp (consistent)
function calculateNightSurcharge(orderTimestamp: Date, basePrice: number): number {
  const hour = orderTimestamp.getHours();
  const isNightTime = hour >= 0 && hour < 6;
  return isNightTime ? basePrice * 0.10 : 0; // 10% surcharge
}

// In order creation:
const orderTimestamp = new Date();
const surcharge = calculateNightSurcharge(orderTimestamp, item.price);
```

**Test Cases:**
```typescript
describe('Night Surcharge', () => {
  it('applies surcharge at 5:59:59 AM', () => {
    const timestamp = new Date('2024-01-01T05:59:59Z');
    expect(calculateNightSurcharge(timestamp, 100)).toBe(10);
  });

  it('no surcharge at 6:00:00 AM', () => {
    const timestamp = new Date('2024-01-01T06:00:00Z');
    expect(calculateNightSurcharge(timestamp, 100)).toBe(0);
  });
});
```

#### Task 2.3: Optimize Product Stock Queries (Fix N+1)
**Files:** `backend/src/routes/orders.ts`
**Current Problem (Lines 182-190):**
```typescript
// N+1 problem: Loop makes separate query for each item
for (const item of orderData.items) {
  const [productStockInfo] = await tx
    .select(...)
    .from(recipes)
    .where(eq(recipes.productId, item.productId))
    .limit(1);
}
```

**Optimized Solution:**
```typescript
// Single batch query for all products
const productIds = orderData.items.map(item => item.productId);

const productStockInfoMap = await tx
  .select({
    productId: recipes.productId,
    stockItemId: recipes.ingredientId,
    quantity: recipes.quantity,
    stockName: stockItems.name,
    currentStock: stockItems.currentStock,
  })
  .from(recipes)
  .innerJoin(stockItems, eq(recipes.ingredientId, stockItems.id))
  .where(inArray(recipes.productId, productIds))
  .then(rows => {
    const map = new Map();
    rows.forEach(row => map.set(row.productId, row));
    return map;
  });

// Then use the map in the loop (no more queries)
for (const item of orderData.items) {
  const stockInfo = productStockInfoMap.get(item.productId);
  // Process stock info
}
```

**Performance Test:**
```typescript
it('should execute ≤2 queries for 10-item order', async () => {
  const queryLogger = jest.fn();
  // Monitor DB queries
  const order = await createOrder(Array(10).fill({ productId: 'burger' }));
  expect(queryLogger).toHaveBeenCalledTimes(2); // 1 for products, 1 for stock
});
```

#### Task 2.4: Add Global Rate Limiting
**Files:** `backend/src/server.ts`, `backend/src/middleware/rateLimiter.ts` (new)
**Implementation:**
```typescript
import rateLimit from 'express-rate-limit';

// General rate limiter
export const generalLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 100, // 100 requests per minute
  message: 'Too many requests, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
});

// Auth rate limiter (stricter)
export const authLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 5, // 5 login attempts per minute
  message: 'Too many login attempts, please try again later',
  skipSuccessfulRequests: true,
});

// Order creation limiter
export const orderLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 20, // 20 orders per minute per IP
  message: 'Order creation rate limit exceeded',
});
```

**Apply in routes:**
```typescript
import { generalLimiter, authLimiter, orderLimiter } from './middleware/rateLimiter';

app.use('/api', generalLimiter); // Global
app.use('/api/login', authLimiter); // Auth
app.use('/api/orders', orderLimiter); // Orders
```

#### Task 2.5: Remove Stack Trace Exposure
**Files:** All routes with error handlers
**Find and Replace:**
```bash
# Find all stack trace exposures
grep -r "error.stack" backend/src/routes/

# Replace pattern:
# OLD:
res.json({ error: 'Failed', stack: error.stack });

# NEW:
res.json({
  error: 'Failed',
  message: process.env.NODE_ENV === 'development' ? error.message : 'An error occurred',
});
```

**Global Error Handler:**
```typescript
// backend/src/middleware/errorHandler.ts
export function errorHandler(
  error: any,
  req: Request,
  res: Response,
  next: NextFunction
) {
  logger.error('Request error', {
    path: req.path,
    method: req.method,
    error: error.message,
    stack: error.stack, // Log it, don't send to client
  });

  res.status(error.status || 500).json({
    error: error.message || 'Internal server error',
    code: error.code || 'INTERNAL_ERROR',
    ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
  });
}
```

---

### Phase 3: Code Quality

#### Task 3.1: Implement Structured Logging
**Files:** `backend/src/utils/logger.ts` (new)
**Implementation:**
```typescript
import winston from 'winston';

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'maa-pos-backend' },
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' }),
  ],
});

if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    ),
  }));
}

export default logger;
```

**Migration Pattern:**
```typescript
// OLD (116 instances):
console.error('[kds/orders] Error:', error);

// NEW:
logger.error('[kds/orders] Failed to fetch orders', {
  error: error.message,
  outletId,
  userId: req.user?.id,
});
```

**Add Request ID Middleware:**
```typescript
import { v4 as uuidv4 } from 'uuid';

app.use((req, res, next) => {
  req.id = uuidv4();
  logger.defaultMeta = { ...logger.defaultMeta, requestId: req.id };
  next();
});
```

#### Task 3.2: Fix TypeScript `any` Types
**Files:** Multiple (`kds.ts`, `general.ts`, `inventory.ts`, `products.ts`)
**Replacements:**

```typescript
// File: kds.ts Line 401
// OLD:
let stationCondition: any = undefined;

// NEW:
import { SQL } from 'drizzle-orm';
let stationCondition: SQL<unknown> | undefined = undefined;

// File: general.ts
// OLD:
const updates: any = {};

// NEW:
const updates: Partial<typeof outlets.$inferInsert> = {};

// File: inventory.ts Line 100
// OLD:
const updateData: any = {...};

// NEW:
const updateData: Partial<typeof stockItems.$inferInsert> = {...};
```

**Enable Strict Mode:**
```json
// tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "strictFunctionTypes": true,
    "strictBindCallApply": true,
    "strictPropertyInitialization": true,
    "noImplicitThis": true,
    "alwaysStrict": true
  }
}
```

#### Task 3.3: Extract Duplicate Code
**Create Helper Services:**

```typescript
// backend/src/helpers/validation.ts
export function validateOutletId(outletId: string | undefined): string {
  if (!outletId) throw new Error('outletId required');
  return outletId;
}

// backend/src/helpers/queries.ts
export async function findStationByName(
  outletId: string,
  stationName: string
) {
  return getStationIdByName(outletId, stationName);
}

// backend/src/helpers/responses.ts
export function successResponse(data: any) {
  return { success: true, data };
}

export function errorResponse(message: string, code?: string) {
  return { success: false, error: message, code };
}
```

**Extract Error Handling Patterns:**
```typescript
// backend/src/helpers/asyncHandler.ts
export const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Usage:
router.get('/endpoint', asyncHandler(async (req, res) => {
  // No try-catch needed!
  const data = await db.select...
  res.json(data);
}));
```

#### Task 3.4: Add JSDoc Documentation
**Template:**
```typescript
/**
 * Retrieves active orders for a specific outlet and optional station
 *
 * @param outletId - The unique identifier of the outlet
 * @param stationName - Optional station name to filter by
 * @param options - Query options (limit, offset)
 * @returns Promise resolving to array of active orders with items
 *
 * @example
 * ```typescript
 * const orders = await getActiveOrders('outlet-123', 'Grill', { limit: 50 });
 * ```
 */
export async function getActiveOrders(
  outletId: string,
  stationName?: string,
  options: { limit?: number; offset?: number } = {}
): Promise<Order[]> {
  // Implementation
}
```

**Apply to All Public Functions:**
- Services in `backend/src/services/`
- Middleware in `backend/src/middleware/`
- Utilities in `backend/src/utils/`

---

### Phase 4: Enterprise Features

#### Task 4.1: Health Check Endpoints
**Files:** `backend/src/routes/health.ts` (new)
**Implementation:**
```typescript
import { Router } from 'express';
import { db } from '../database/db';
import { getIO } from '../services/socketio';
import logger from '../utils/logger';

const router = Router();

router.get('/health', async (req, res) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      database: 'unknown',
      socketio: 'unknown',
    },
  };

  try {
    // Check database
    await db.execute(sql`SELECT 1`);
    health.services.database = 'healthy';
  } catch (error) {
    health.services.database = 'unhealthy';
    health.status = 'unhealthy';
    logger.error('Database health check failed', { error });
  }

  try {
    // Check Socket.IO
    const io = getIO();
    health.services.socketio = io ? 'healthy' : 'unhealthy';
  } catch (error) {
    health.services.socketio = 'unhealthy';
    health.status = 'unhealthy';
    logger.error('Socket.IO health check failed', { error });
  }

  const statusCode = health.status === 'healthy' ? 200 : 503;
  res.status(statusCode).json(health);
});

router.get('/health/live', (req, res) => {
  // Kubernetes liveness probe - simple check
  res.status(200).json({ status: 'alive' });
});

router.get('/health/ready', async (req, res) => {
  // Kubernetes readiness probe - thorough check
  try {
    await db.execute(sql`SELECT 1`);
    res.status(200).json({ status: 'ready' });
  } catch {
    res.status(503).json({ status: 'not ready' });
  }
});

export default router;
```

#### Task 4.2: Sentry Integration
**Files:** `backend/src/utils/sentry.ts`, `apps/web_dashboard/app/utils/sentry.ts`
**Backend Setup:**
```typescript
import * as Sentry from '@sentry/node';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 1.0,
  beforeSend(event, hint) {
    // Filter out sensitive data
    if (event.request?.headers) {
      delete event.request.headers.authorization;
    }
    return event;
  },
});

// Add context to all errors
export function setSentryUser(userId: string, outletId: string) {
  Sentry.setUser({ id: userId, outletId });
}

export function captureSentryError(error: Error, context?: any) {
  Sentry.captureException(error, { extra: context });
}
```

**Express Integration:**
```typescript
import * as Sentry from '@sentry/node';

app.use(Sentry.Handlers.requestHandler());
app.use(Sentry.Handlers.tracingHandler());

// Routes...

app.use(Sentry.Handlers.errorHandler());
```

**Frontend Setup:**
```typescript
import * as Sentry from '@sentry/react';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  integrations: [new Sentry.BrowserTracing()],
  tracesSampleRate: 1.0,
});
```

#### Task 4.3: Implement Pagination
**Files:** `backend/src/routes/orders.ts`, `backend/src/helpers/pagination.ts`
**Cursor-Based Pagination:**
```typescript
// helpers/pagination.ts
export interface PaginationParams {
  cursor?: string; // Last item ID from previous page
  limit?: number;  // Items per page (default 50, max 100)
}

export interface PaginatedResponse<T> {
  data: T[];
  nextCursor: string | null;
  hasMore: boolean;
  total?: number;
}

export function paginateQuery<T extends { id: string }>(
  items: T[],
  limit: number
): PaginatedResponse<T> {
  const hasMore = items.length > limit;
  const data = hasMore ? items.slice(0, limit) : items;
  const nextCursor = hasMore ? data[data.length - 1].id : null;

  return { data, nextCursor, hasMore };
}
```

**Route Implementation:**
```typescript
router.get('/api/orders', async (req, res) => {
  const { cursor, limit = 50 } = req.query;
  const maxLimit = Math.min(Number(limit), 100);

  let query = db
    .select()
    .from(orders)
    .where(eq(orders.outletId, outletId))
    .orderBy(desc(orders.createdAt))
    .limit(maxLimit + 1); // Fetch one extra to check hasMore

  if (cursor) {
    query = query.where(sql`${orders.id} < ${cursor}`);
  }

  const items = await query;
  const response = paginateQuery(items, maxLimit);

  res.json(response);
});
```

**Frontend Infinite Scroll:**
```typescript
const [orders, setOrders] = useState([]);
const [cursor, setCursor] = useState(null);
const [loading, setLoading] = useState(false);

async function loadMore() {
  setLoading(true);
  const response = await fetch(`/api/orders?cursor=${cursor}&limit=50`);
  const { data, nextCursor, hasMore } = await response.json();

  setOrders(prev => [...prev, ...data]);
  setCursor(nextCursor);
  setLoading(false);
}
```

#### Task 4.4: Redis Caching
**Files:** `backend/src/services/cache.ts` (new)
**Redis Setup:**
```typescript
import Redis from 'ioredis';

const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
  password: process.env.REDIS_PASSWORD,
});

export async function getCached<T>(
  key: string,
  ttl: number,
  fetchFn: () => Promise<T>
): Promise<T> {
  // Try cache first
  const cached = await redis.get(key);
  if (cached) {
    return JSON.parse(cached);
  }

  // Cache miss - fetch and store
  const data = await fetchFn();
  await redis.setex(key, ttl, JSON.stringify(data));
  return data;
}

export async function invalidateCache(pattern: string): Promise<void> {
  const keys = await redis.keys(pattern);
  if (keys.length > 0) {
    await redis.del(...keys);
  }
}
```

**Usage in Routes:**
```typescript
// Cache product list (1 hour TTL)
router.get('/api/products', async (req, res) => {
  const outletId = req.user!.outletId;

  const products = await getCached(
    `products:${outletId}`,
    3600, // 1 hour
    async () => {
      return db.select().from(products).where(eq(products.outletId, outletId));
    }
  );

  res.json(products);
});

// Invalidate on update
router.post('/api/products', async (req, res) => {
  const product = await db.insert(products).values(...);

  // Invalidate cache
  await invalidateCache(`products:${outletId}`);

  res.json(product);
});
```

**Cache Warming:**
```typescript
// backend/src/jobs/cacheWarmer.ts
export async function warmCache() {
  const outlets = await db.select({ id: outlets.id }).from(outlets);

  for (const outlet of outlets) {
    // Warm product cache
    await getCached(`products:${outlet.id}`, 3600, async () => {
      return db.select().from(products).where(eq(products.outletId, outlet.id));
    });

    // Warm station cache
    await getCached(`stations:${outlet.id}`, 3600, async () => {
      return db.select().from(kitchenStations).where(eq(kitchenStations.outletId, outlet.id));
    });
  }
}

// Run every hour
setInterval(warmCache, 60 * 60 * 1000);
```

#### Task 4.5: Audit Trail
**Files:** `backend/src/database/schema.ts`, `backend/src/middleware/auditLog.ts`
**Schema:**
```typescript
export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id).notNull(),
  userId: uuid('user_id').references(() => staff.id),
  action: varchar('action', { length: 50 }).notNull(), // 'bump', 'recall', 'status_change'
  entityType: varchar('entity_type', { length: 50 }).notNull(), // 'order', 'order_item'
  entityId: uuid('entity_id').notNull(),
  beforeState: jsonb('before_state'),
  afterState: jsonb('after_state'),
  metadata: jsonb('metadata'), // Additional context
  ipAddress: varchar('ip_address', { length: 45 }),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  outletIdIdx: index('audit_logs_outlet_id_idx').on(table.outletId),
  entityIdx: index('audit_logs_entity_idx').on(table.entityType, table.entityId),
  createdAtIdx: index('audit_logs_created_at_idx').on(table.createdAt),
}));
```

**Audit Log Helper:**
```typescript
// backend/src/helpers/auditLog.ts
export async function createAuditLog(params: {
  outletId: string;
  userId?: string;
  action: string;
  entityType: string;
  entityId: string;
  beforeState?: any;
  afterState?: any;
  metadata?: any;
  req?: Request;
}) {
  return db.insert(auditLogs).values({
    outletId: params.outletId,
    userId: params.userId,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    beforeState: params.beforeState,
    afterState: params.afterState,
    metadata: params.metadata,
    ipAddress: params.req?.ip,
    userAgent: params.req?.headers['user-agent'],
  });
}
```

**Usage in KDS Routes:**
```typescript
// On bump
router.patch('/api/kds/orders/:id/bump', async (req, res) => {
  const { id } = req.params;

  // Get before state
  const [before] = await db.select().from(orderItems).where(eq(orderItems.id, id));

  // Update
  const [after] = await db.update(orderItems)
    .set({ kdsStatus: 'bumped', bumpedAt: new Date() })
    .where(eq(orderItems.id, id))
    .returning();

  // Log the change
  await createAuditLog({
    outletId: req.user!.outletId,
    userId: req.user!.id,
    action: 'bump',
    entityType: 'order_item',
    entityId: id,
    beforeState: before,
    afterState: after,
    req,
  });

  res.json(after);
});
```

**Query Audit Logs:**
```typescript
router.get('/api/audit-logs', async (req, res) => {
  const { entityType, entityId, startDate, endDate } = req.query;
  const outletId = req.user!.outletId;

  let query = db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.outletId, outletId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(100);

  if (entityType) {
    query = query.where(eq(auditLogs.entityType, entityType as string));
  }

  if (entityId) {
    query = query.where(eq(auditLogs.entityId, entityId as string));
  }

  if (startDate) {
    query = query.where(sql`${auditLogs.createdAt} >= ${startDate}`);
  }

  const logs = await query;
  res.json(logs);
});
```

---

## Constraints & Assumptions

### Technical Constraints
- **Database:** PostgreSQL (Supabase) - cannot change
- **Backend:** Express.js with Drizzle ORM - must maintain
- **Frontend:** Next.js with React - must maintain
- **Real-time:** Socket.IO - must maintain
- **Deployment:** Azure Functions (current) - should support

### Timeline Constraints
- **4 weeks total** (68 hours development time)
- **2 developers** working in parallel
- **Week 1 is critical** - cannot deploy without Phase 1 fixes
- **Weeks 2-4 can be adjusted** based on priorities

### Resource Constraints
- **No additional infrastructure costs** in Phase 1-3
- **Redis required for Phase 4** - minimal cost (~$10/month)
- **Sentry free tier sufficient** initially (5k events/month)
- **Developer availability:** Full-time for 4 weeks

### Assumptions
- **Database schema changes allowed** (for audit logs)
- **Environment variables can be updated** (CORS, Redis, Sentry)
- **Code reviews can happen async** (not blocking)
- **Testing can run in parallel** with development
- **Production deployment** can be gradual (feature flags if needed)

---

## Out of Scope

### Explicitly NOT Building (This Phase)
1. **Order Cancellation UI** - Deferred to Phase 5 (optional features)
2. **Station Admin UI** - Backend ready, frontend deferred
3. **KDS Audio Alerts** - Low priority, deferred
4. **Aggregator Orders Integration** - Future feature
5. **E-Invoice Service** - Separate project
6. **Ingredients Table Migration** - Not needed for KDS
7. **Mobile App** - Web-only for now
8. **Multi-language Support** - English only
9. **Advanced Analytics Dashboard** - Basic metrics only
10. **Role-based Permissions Granularity** - Current roles sufficient

### Features to Remain As-Is
- **Product Management** - Working, no changes needed
- **Table Management** - Working, no changes needed
- **Staff Management** - Working, no changes needed
- **Category Management** - Working, no changes needed

---

## Dependencies

### External Dependencies
1. **Supabase Database Access** - Required for all phases
   - **Owner:** DevOps team
   - **Status:** Available
   - **Risk:** Low

2. **Redis Instance** - Required for Phase 4 Task 4.4
   - **Owner:** DevOps team
   - **Status:** Not yet provisioned
   - **Risk:** Low (can use local Redis for development)

3. **Sentry Account** - Required for Phase 4 Task 4.2
   - **Owner:** Development team
   - **Status:** Need to create account
   - **Risk:** Low (free tier available)

4. **Production Environment Access** - Required for deployment
   - **Owner:** DevOps team
   - **Status:** Available (Azure Functions)
   - **Risk:** Medium (need deployment permissions)

### Internal Dependencies
1. **Testing Environment** - Required for all phases
   - **Owner:** QA team
   - **Status:** Available
   - **Risk:** Low

2. **Code Review Process** - Required for all changes
   - **Owner:** Tech lead
   - **Status:** Available
   - **Risk:** Low

3. **Staging Environment** - Required before production
   - **Owner:** DevOps team
   - **Status:** Not yet configured
   - **Risk:** Medium (can test locally initially)

### Library Dependencies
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

---

## Risk Assessment

### High Risks
1. **Inventory Bug Complexity** - Risk: Medium
   - Mitigation: Thorough testing before deploying fix
   - Rollback plan: Keep old code commented, feature flag

2. **Production Downtime During Deployment** - Risk: Medium
   - Mitigation: Deploy in phases, blue-green deployment
   - Rollback plan: Automated rollback script

3. **Performance Regression** - Risk: Low
   - Mitigation: Load testing before production
   - Monitoring: Track performance metrics post-deployment

### Medium Risks
1. **Redis Unavailability** - Risk: Low
   - Mitigation: Graceful degradation (fallback to DB)
   - Monitoring: Alert on cache failures

2. **Sentry Integration Issues** - Risk: Low
   - Mitigation: Test in staging first
   - Fallback: Can operate without Sentry temporarily

3. **TypeScript Strict Mode Breaking Changes** - Risk: Medium
   - Mitigation: Gradual rollout, fix type errors incrementally
   - Rollback: Can disable strict mode temporarily

### Low Risks
1. **Documentation Incomplete** - Risk: Low
   - Mitigation: JSDoc comments during development
   - Impact: Doesn't block deployment

2. **Test Coverage Below Target** - Risk: Low
   - Mitigation: Focus on critical paths first
   - Impact: Can improve coverage post-launch

---

## Testing Strategy

### Phase 1 Testing (Critical Fixes)
- **Inventory Bug:**
  - Unit tests: Verify single deduction
  - Integration tests: Full order flow
  - Load test: 1000 orders, check inventory accuracy

- **Error Boundaries:**
  - Unit tests: Error boundary catches errors
  - Manual tests: Send malformed orders
  - Verify: Other orders remain visible

- **CORS:**
  - Security scan: Verify unauthorized connections blocked
  - Manual test: Connect from different domains

- **Socket.IO:**
  - Unit tests: Error logging works
  - Integration tests: Event emission under load
  - Manual test: Disconnect server, verify errors logged

- **outletId Validation:**
  - Unit tests: Middleware returns 400
  - Integration tests: All routes validated
  - Security test: Attempt requests without outletId

### Phase 2 Testing (High Priority)
- **Station Lookup:**
  - Unit tests: Helper function returns correct ID
  - Regression tests: Same results as before

- **Night Surcharge:**
  - Unit tests: Boundary conditions (5:59, 6:00)
  - Integration tests: Full order flow with surcharge

- **N+1 Queries:**
  - Performance tests: Query count ≤2 for 10-item order
  - Load tests: 100 concurrent orders

- **Rate Limiting:**
  - Unit tests: Limits enforced correctly
  - Load tests: 429 errors after limit

### Phase 3 Testing (Code Quality)
- **Structured Logging:**
  - Manual verification: Logs are JSON formatted
  - Test: All 116 console.error replaced

- **TypeScript:**
  - Compilation tests: No errors in strict mode
  - IDE tests: Autocomplete works

### Phase 4 Testing (Enterprise)
- **Health Checks:**
  - Manual tests: Endpoint returns <100ms
  - Failure tests: DB down returns 503

- **Sentry:**
  - Manual tests: Trigger error, verify in Sentry
  - Alert tests: Verify alerts fire

- **Pagination:**
  - Unit tests: Cursor logic correct
  - Load tests: Paginate 1000 orders

- **Redis:**
  - Unit tests: Cache hit/miss logic
  - Performance tests: Verify 80%+ hit rate

- **Audit Trail:**
  - Integration tests: All actions logged
  - Query tests: Retrieve logs by entity

### Acceptance Criteria for Production
- [ ] All Phase 1 tests pass (100%)
- [ ] Performance: Order creation <500ms (p95)
- [ ] Error rate: <0.1% over 24 hours
- [ ] Load test: 100 concurrent orders
- [ ] Security scan: No critical vulnerabilities
- [ ] Manual testing: 2 hours of real-world usage
- [ ] Rollback plan documented and tested

---

## Deployment Plan

### Phase 1 Deployment (Week 1)
1. **Deploy to Staging** (Day 4)
   - Run all tests
   - Manual QA testing (2 hours)
   - Performance testing

2. **Deploy to Production** (Day 5)
   - Blue-green deployment
   - Monitor for 1 hour
   - Rollback if error rate >0.5%

### Phase 2 Deployment (Week 2)
- Same process as Phase 1
- Can be deployed independently

### Phase 3 Deployment (Week 3)
- Logging changes are non-breaking
- Can be deployed gradually

### Phase 4 Deployment (Week 4)
- Requires Redis provisioning first
- Sentry account must be created
- Gradual rollout with feature flags

### Rollback Plan
```bash
# If deployment fails:
1. Stop accepting new orders (maintenance mode)
2. Revert to previous Docker image
3. Verify health checks pass
4. Resume accepting orders
5. Investigate failure, fix, redeploy
```

---

## Success Metrics (Post-Implementation)

### Week 1 (After Phase 1)
- ✅ Inventory accuracy: 99%+ (baseline: 85%)
- ✅ KDS crash rate: 0 in 48 hours (baseline: 2-3/day)
- ✅ Security scan: Pass (no CORS vulnerabilities)
- ✅ Error visibility: 100% of Socket.IO errors logged

### Week 2 (After Phase 2)
- ✅ Order creation time: <500ms p95 (baseline: 2-5s)
- ✅ Database queries per order: ≤2 (baseline: 10+)
- ✅ Rate limiting: Active on all endpoints

### Week 3 (After Phase 3)
- ✅ Code duplication: <5% (baseline: ~30%)
- ✅ TypeScript errors: 0 (strict mode)
- ✅ Structured logs: 100% (baseline: 0%)

### Week 4 (After Phase 4)
- ✅ Health check: <100ms response time
- ✅ Cache hit rate: >80%
- ✅ Error tracking: 100% errors in Sentry
- ✅ Audit trail: 100% of KDS actions logged

### Overall (After 4 Weeks)
- ✅ System uptime: 99.9%
- ✅ Revenue loss prevented: ₹50,000+/month
- ✅ Support tickets: 70% reduction
- ✅ Incident response time: 90% faster (30min → 3min)
- ✅ Test coverage: >60%
- ✅ Production-ready: Yes

---

## Maintenance Plan

### Post-Launch Monitoring (First Month)
- **Daily:** Review error rates, check Sentry
- **Weekly:** Review audit logs, check inventory accuracy
- **Monthly:** Performance review, optimize queries

### Ongoing (After First Month)
- **Weekly:** Review metrics dashboard
- **Monthly:** Security audit, dependency updates
- **Quarterly:** Performance optimization review

### Support Escalation
1. **Level 1:** Support team (check logs, restart services)
2. **Level 2:** DevOps (infrastructure issues)
3. **Level 3:** Development team (code bugs)

---

## Appendix

### Glossary
- **KDS:** Kitchen Display System
- **N+1 Query:** Performance anti-pattern where 1 query triggers N additional queries
- **CORS:** Cross-Origin Resource Sharing
- **JWT:** JSON Web Token
- **TTL:** Time To Live (cache expiration)
- **p95:** 95th percentile (95% of requests faster than this)

### References
- System Audit Report: `SYSTEM_AUDIT_REPORT.md`
- Action Plan: `ACTION_PLAN.md`
- Testing Summary: `TESTING_SUMMARY.md`
- Fixes Applied: `FIXES_APPLIED.md`

### Contact
- **Product Manager:** [Your Name]
- **Tech Lead:** [Name]
- **DevOps Lead:** [Name]
- **QA Lead:** [Name]

---

**Document Status:** Draft
**Last Updated:** 2026-02-11T10:01:24Z
**Next Review:** After Phase 1 Completion
