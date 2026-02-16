---
name: pos-enterprise-upgrade
status: backlog
created: 2026-02-15T17:18:58Z
updated: 2026-02-15T17:32:29Z
progress: 0%
prd: .claude/prds/pos-enterprise-upgrade.md
github: https://github.com/Obulesu003/maapos/issues/48
---

# Epic: POS Enterprise Upgrade

## Overview

Transform the MAA POS system from a functional SMB product into an enterprise-grade, licensable platform for Fortune 500 companies. The system currently runs Next.js 14 + Supabase with direct client-to-database queries, localStorage auth, stubbed payment verification, and several incomplete features (held orders, split billing). This epic addresses all gaps across security, reliability, feature completeness, compliance, and scalability.

## Architecture Decisions

### 1. Supabase Edge Functions as API Layer (not Express)
**Rationale:** Stay within the Supabase ecosystem. Edge Functions provide serverless scaling, built-in auth integration, and eliminate a separate deployment target. The legacy Express backend is archived and shouldn't be revived — Edge Functions are the modern equivalent with less operational overhead.

### 2. Zustand for State Management (not Redux)
**Rationale:** Zustand is lighter than Redux Toolkit, has zero boilerplate, and integrates naturally with React hooks. The POS state (cart, customer, order type) is well-scoped and doesn't need Redux's middleware complexity. Zustand's `persist` middleware handles IndexedDB integration for offline support.

### 3. Dexie.js for IndexedDB (not raw IndexedDB)
**Rationale:** Dexie provides a clean Promise-based API over IndexedDB, handles versioning/migrations, and has built-in sync capabilities. Critical for offline cart persistence and order queue.

### 4. next-intl for i18n (not react-i18next)
**Rationale:** Native Next.js App Router integration, server component support, and type-safe message keys. Avoids the client-bundle bloat of react-i18next.

### 5. Leverage Existing Supabase Auth (not custom JWT)
**Rationale:** Supabase Auth already supports JWT + refresh tokens, SAML/OIDC SSO, MFA, and session management. Instead of building custom auth, migrate from the current PIN-in-localStorage approach to Supabase Auth with custom claims for roles. This reuses existing RLS policies.

### 6. Incremental Migration (not big-bang rewrite)
**Rationale:** Each task delivers independently deployable value. The existing POS continues to work while new features are added behind feature flags. Zero-downtime migrations for all schema changes.

## Technical Approach

### Frontend Components
- **Refactor `page.tsx` (770 lines)** into feature modules: `useCart`, `useOrder`, `useCustomer`, `usePayment` hooks
- **Zustand stores** with `persist` middleware writing to IndexedDB via Dexie
- **Error boundaries** with retry capability wrapping each POS section
- **Service worker** for static asset caching and offline detection
- **i18n** via next-intl with namespace-per-page message files
- **Accessibility** layer: focus management, ARIA live regions, keyboard shortcuts

### Backend Services (Supabase Edge Functions)
- `POST /api/v1/orders` — Order creation with server-side tax/discount calculation
- `POST /api/v1/payments/webhook` — Razorpay/Stripe webhook handler with signature verification
- `POST /api/v1/payments/refund` — Refund with manager approval check
- `GET /api/v1/reports/{type}` — Analytics queries with date range + outlet filters
- `POST /api/v1/sync` — Offline order batch sync endpoint
- All endpoints: rate limiting, request validation, audit logging middleware

### Database Changes
- **New tables:** payment_transactions, refunds, held_orders, loyalty_points, customer_tiers, audit_logs_v2, sessions, reservations, menu_schedules, allergen_info, feature_flags
- **Modified tables:** orders (tip_amount, split_group_id, offline_id), customers (tier_id, loyalty_points, preferences), staff (sso_id, mfa_enabled), outlets (timezone, currency, locale), products (allergens, schedule_id)
- **All migrations** use `IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS` for zero-downtime deployment

### Infrastructure
- Supabase Pro/Scale tier for production (connection pooling via Supavisor)
- Vercel Edge for frontend with ISR for static pages
- Sentry for error tracking with source maps
- Supabase Dashboard + custom Grafana for observability

## Implementation Strategy

### Phased Delivery
Each task is independently deployable and tested. Tasks 1-4 form the critical foundation. Tasks 5-7 complete missing features. Tasks 8-10 add enterprise differentiators.

### Risk Mitigation
- **Feature flags** per outlet to gradually roll out changes
- **Shadow mode** for new API layer: run alongside direct Supabase calls, compare results
- **Database migrations** are always additive (add columns/tables, never drop)
- **Rollback plan** for each task documented in the task itself

### Testing Approach
- Unit tests for all Edge Functions (Deno test)
- Integration tests for payment flows (Razorpay test mode)
- E2E tests with Playwright for critical POS flows
- Load testing with k6 for 50 concurrent terminals per outlet
- Accessibility audits with axe-core after each UI task

## Task Breakdown Preview

- [ ] Task 1: Backend API Layer & Auth Migration — Move business logic to Supabase Edge Functions, migrate auth to Supabase Auth with JWT + RBAC
- [ ] Task 2: Payment Processing Hardening — Webhook verification, payment_transactions table, refund workflow, dynamic gateway config, tip support
- [ ] Task 3: POS State Management & Offline Support — Zustand stores, IndexedDB persistence via Dexie, offline order queue, service worker, cart recovery
- [ ] Task 4: Audit Logging & Compliance Infrastructure — Immutable audit_logs_v2 table, middleware that logs every mutation, export to CSV/PDF, data retention policies
- [ ] Task 5: Held Orders & Split Billing — Database-backed held orders with recall/expire, complete split billing with mixed payment methods and separate receipts
- [ ] Task 6: Table Management & Reservations — Floor plan editor, reservation system, table merge/split, waitlist with status lifecycle
- [ ] Task 7: Customer Loyalty & CRM — Loyalty points ledger, tier management, preferences, communication history, post-order feedback
- [ ] Task 8: Advanced Menu & Delivery Integration — Menu scheduling, combo deals, allergen info, aggregator API integration (Swiggy/Zomato)
- [ ] Task 9: i18n, Accessibility & UI Polish — next-intl integration, WCAG 2.1 AA compliance, keyboard navigation, error boundaries, responsive fixes
- [ ] Task 10: Enterprise Analytics, Performance & Scale — Cross-outlet dashboards, scheduled reports, performance optimization, load testing, connection pooling

## Dependencies

### External
- **Razorpay** — Webhook endpoint URL must be registered in Razorpay dashboard
- **Supabase** — Edge Functions GA, Supavisor connection pooling
- **Swiggy/Zomato** — API access approval (Task 8 dependency)
- **SSO IdP** — Enterprise customer provides SAML/OIDC metadata (Task 1 dependency for SSO)

### Internal
- **KDS Epic** must be stable before Task 2 (payment changes touch order flow)
- **Task 1 (API + Auth)** blocks Tasks 2, 4, 5, 8 (all need the API layer)
- **Task 3 (State Management)** blocks Task 5 (held orders needs Zustand stores)
- **Task 4 (Audit)** should complete before Task 10 (compliance verification)

### Task Dependency Graph
```
Task 1 (API + Auth) ──┬──→ Task 2 (Payments)
                      ├──→ Task 4 (Audit) ──→ Task 10 (Analytics + Scale)
                      ├──→ Task 5 (Held/Split)
                      └──→ Task 8 (Menu + Delivery)

Task 3 (Offline) ─────→ Task 5 (Held/Split)

Tasks 6, 7, 9 are independent and can run in parallel after Task 1.
```

## Success Criteria (Technical)

| Metric | Gate |
|--------|------|
| All Edge Functions have unit tests | > 80% coverage |
| Payment webhook signature verified | Cryptographic, not stubbed |
| Cart survives page refresh | 100% recovery rate |
| Offline order sync | < 30s after reconnection |
| Audit log completeness | Every mutation logged with actor + timestamp |
| POS page load | < 2s on 4G (Lighthouse > 80) |
| Order creation latency | < 500ms P95 via API |
| Concurrent terminals | 50 per outlet (k6 load test) |
| Accessibility | 0 critical axe violations |
| Split billing | All 3 modes functional with mixed payments |
| Held orders | Create, recall, expire, transfer — all tested |

## Estimated Effort

| Task | Complexity | Estimate |
|------|-----------|----------|
| 1. API + Auth | High | Large — foundational, touches every flow |
| 2. Payments | High | Large — security-critical, multi-gateway |
| 3. Offline/State | Medium | Medium — Zustand + Dexie integration |
| 4. Audit/Compliance | Medium | Medium — append-only logging + export |
| 5. Held/Split | Medium | Medium — DB-backed + UI completion |
| 6. Tables/Reservations | Medium | Medium — new UI + schema |
| 7. Loyalty/CRM | Medium | Medium — new schema + UI |
| 8. Menu/Delivery | High | Large — external API integrations |
| 9. i18n/Accessibility | Medium | Medium — systematic UI pass |
| 10. Analytics/Scale | High | Large — dashboards + load testing |

**Critical Path:** Task 1 → Task 2 → Task 4 → Task 10
**Parallel Track A:** Task 3 → Task 5
**Parallel Track B:** Task 6, Task 7, Task 9 (independent after Task 1)

## Tasks Created
- [ ] #49 - Backend API Layer & Auth Migration (parallel: false, foundation)
- [ ] #51 - Payment Processing Hardening (parallel: false, depends: #49)
- [ ] #53 - POS State Management & Offline Support (parallel: true)
- [ ] #55 - Audit Logging & Compliance Infrastructure (parallel: false, depends: #49)
- [ ] #57 - Held Orders & Split Billing (parallel: false, depends: #49, #53)
- [ ] #50 - Table Management & Reservations (parallel: true, depends: #49)
- [ ] #52 - Customer Loyalty & CRM (parallel: true, depends: #49)
- [ ] #54 - Advanced Menu & Delivery Integration (parallel: true, depends: #49)
- [ ] #56 - i18n, Accessibility & UI Polish (parallel: true, depends: #49)
- [ ] #58 - Enterprise Analytics, Performance & Scale (parallel: false, depends: #49, #55)

Total tasks: 10
Parallel tasks: 5 (53, 50, 52, 54, 56)
Sequential tasks: 5 (49, 51, 55, 57, 58)
