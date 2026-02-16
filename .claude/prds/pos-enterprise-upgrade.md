---
name: pos-enterprise-upgrade
description: Comprehensive upgrade of the POS system to enterprise-grade quality for Fortune 500 licensing
status: backlog
created: 2026-02-15T17:11:57Z
updated: 2026-02-15T17:11:57Z
---

# PRD: POS Enterprise Upgrade

## Executive Summary

The MAA POS system is a functional multi-tenant point-of-sale platform built on Next.js + Supabase with real-time KDS, inventory management, and multiple payment methods. While it serves small-to-medium operations well, it requires significant hardening across security, reliability, scalability, compliance, and UX polish to meet Fortune 500 enterprise licensing standards. This PRD defines the full scope of upgrades needed to transform the current POS into an enterprise-grade, licensable product.

## Problem Statement

### Current State
The POS system has solid foundations — multi-tenancy via outlet-scoped RLS, real-time KDS with priority/rush handling, inventory tracking with stock variants, and a modern dark-themed UI. However, several critical gaps prevent enterprise adoption:

1. **No dedicated backend API layer** — Frontend queries Supabase directly, exposing business logic and database structure to the client
2. **Payment verification is stubbed** — `verifyPayment()` returns `true` always; no webhook handling
3. **No proper session management** — localStorage-based auth with no token refresh or expiry
4. **Missing compliance infrastructure** — No comprehensive audit logging, no GDPR support, no SOC 2 readiness
5. **Cart state lost on refresh** — No persistence layer for in-progress orders
6. **Held orders are mocked** — Alert-based placeholder instead of real implementation
7. **Split billing incomplete** — Component exists but marked "Coming Soon"
8. **No offline-first for POS** — Only KDS has offline queue; POS loses state on network drop
9. **Hardcoded configuration** — UPI ID, Razorpay test key, night surcharge hours baked into code
10. **No multi-currency, multi-language, or multi-timezone support**

### Why Now
Fortune 500 companies require SOC 2 compliance, SLA guarantees, audit trails, role-based access control, and battle-tested reliability. The current system cannot pass enterprise procurement security reviews in its current state.

## User Stories

### Persona 1: Enterprise IT Administrator
- **As an** IT admin deploying MAA POS across 500+ locations, **I want** centralized configuration management, SSO integration, and role-based access control **so that** I can manage the fleet without per-location manual setup.
- **Acceptance Criteria:**
  - SSO via SAML/OIDC for staff login
  - Centralized outlet configuration dashboard
  - Role hierarchy: Super Admin > Org Admin > Outlet Manager > Captain > Waiter
  - Audit log for all configuration changes

### Persona 2: Restaurant Floor Manager
- **As a** floor manager, **I want** the POS to work reliably during peak hours even with intermittent connectivity **so that** orders are never lost.
- **Acceptance Criteria:**
  - Cart persists across page refresh and network drops
  - Offline order queue with automatic sync when connectivity returns
  - Visual indicator of online/offline status
  - All offline orders sync within 30 seconds of reconnection

### Persona 3: Finance/Compliance Officer
- **As a** compliance officer, **I want** complete audit trails for every transaction, void, discount, and refund **so that** we pass SOC 2 and tax audits.
- **Acceptance Criteria:**
  - Every action logged with who, what, when, and from where (IP/terminal)
  - Immutable audit log (append-only, no deletions)
  - Export to CSV/PDF for auditors
  - Data retention policies configurable per regulation (GDPR, local tax laws)

### Persona 4: Cashier/POS Operator
- **As a** cashier, **I want** fast, reliable payment processing with split billing and tip support **so that** I can serve customers without delays.
- **Acceptance Criteria:**
  - Payment completes in under 3 seconds
  - Split bill by equal, by item, or custom amount — fully functional
  - Tip entry with preset percentages
  - Automatic receipt printing on payment completion
  - Clear error messages if payment fails with retry option

### Persona 5: Multi-Location Operations Director
- **As an** operations director managing 200 outlets, **I want** real-time dashboards showing sales, inventory, and staff performance across all locations **so that** I can make data-driven decisions.
- **Acceptance Criteria:**
  - Cross-outlet analytics dashboard
  - Real-time sales comparison across locations
  - Inventory alerts aggregated across outlets
  - Staff performance benchmarking

## Requirements

### Functional Requirements

#### FR-1: Backend API Layer
- Implement dedicated API layer (Supabase Edge Functions or Express.js) between frontend and database
- All business logic moves server-side (tax calculation, discount validation, payment verification)
- Rate limiting per endpoint
- Request validation and sanitization
- API versioning (v1, v2) for backwards compatibility

#### FR-2: Authentication & Authorization Overhaul
- Replace localStorage PIN auth with proper JWT + refresh token flow
- SSO support via SAML 2.0 and OIDC (for enterprise customers)
- Multi-factor authentication option for managers/admins
- Session timeout with configurable duration
- Concurrent session management (limit active sessions per staff)
- Role-based permission matrix with granular action-level control

#### FR-3: Payment Processing Hardening
- Implement Razorpay webhook handler for payment status confirmation
- Replace stubbed `verifyPayment()` with cryptographic signature verification
- Add payment_transactions table for full payment lifecycle tracking
- Support refunds with approval workflow (manager authorization required)
- Tip entry and processing
- End-of-day payment reconciliation report
- PCI DSS Level 4 compliance for card handling
- Dynamic UPI ID from outlet settings (remove hardcoded value)
- Multi-gateway support (Razorpay + Stripe + local gateways per region)

#### FR-4: Complete Held Orders System
- Replace mock held orders with real database-backed implementation
- Hold order with reason (waiting for customer, kitchen delay, etc.)
- Recall held order to any terminal
- Auto-expire held orders after configurable timeout
- Held order count badge on POS interface
- Transfer held order between tables

#### FR-5: Split Billing (Complete Implementation)
- Split by equal parts (2-way, 3-way, N-way)
- Split by item (assign items to individual bills)
- Split by custom amount
- Mixed payment methods per split (one pays cash, another card)
- Print separate receipts per split
- Track split payments as linked transactions

#### FR-6: Offline-First POS
- Persist cart state in IndexedDB (not just localStorage)
- Queue all operations (orders, payments, customer creation) when offline
- Conflict resolution strategy for concurrent offline terminals
- Visual online/offline status indicator with last sync timestamp
- Automatic sync with retry and exponential backoff
- Offline mode supports: order creation, held orders, cash payments
- Online-only operations clearly marked: card/UPI payments, refunds

#### FR-7: Enterprise Reporting & Analytics
- Real-time sales dashboard (hourly, daily, weekly, monthly)
- Cross-outlet comparison reports
- Staff performance metrics (orders/hour, average ticket, upsell rate)
- Inventory turnover and waste reports
- Payment method distribution
- Peak hour analysis
- Customer frequency and lifetime value
- Export to CSV, PDF, Excel
- Scheduled report delivery via email

#### FR-8: Customer Relationship Management
- Loyalty points system with configurable earn/burn rates
- Customer tier management (Bronze, Silver, Gold, Platinum)
- Customer preferences and dietary restrictions
- Communication history (SMS, WhatsApp notifications)
- Birthday/anniversary auto-promotions
- Customer feedback collection post-order

#### FR-9: Advanced Menu Management
- Menu scheduling (breakfast, lunch, dinner menus with time-based availability)
- Combo deals and bundle pricing
- Allergen information per product (mandatory in many jurisdictions)
- Nutritional information display
- Dynamic pricing rules (happy hour, event-based)
- 86'd items (temporarily unavailable) with reason tracking

#### FR-10: Delivery & Aggregator Integration
- Complete Swiggy/Zomato/UberEats API integration
- Delivery address management with geocoding
- Delivery assignment and tracking
- Estimated delivery time calculation
- Aggregator order auto-acceptance rules
- Commission tracking per aggregator

#### FR-11: Multi-Language & Localization
- i18n framework for all UI strings
- Support for English, Hindi, and regional languages
- RTL layout support for Arabic markets
- Currency formatting per locale
- Date/time formatting per timezone
- Tax rule configuration per jurisdiction (GST, VAT, Sales Tax)

#### FR-12: Table Management Enhancement
- Visual floor plan editor (drag-and-drop table layout)
- Table reservation system with time slots
- Table merge/split for large parties
- Table status lifecycle: vacant → reserved → seated → ordered → billed → cleaning → vacant
- Wait time estimation
- Waitlist management with SMS notifications

### Non-Functional Requirements

#### NFR-1: Performance
- POS page initial load: < 2 seconds on 4G connection
- Order creation: < 500ms end-to-end
- Payment processing: < 3 seconds
- Menu search: < 100ms response
- Support 50 concurrent terminals per outlet without degradation
- Support 10,000+ products per outlet
- Database query response: < 200ms for 95th percentile

#### NFR-2: Security
- All data encrypted in transit (TLS 1.3) and at rest (AES-256)
- PCI DSS Level 4 compliance for payment data
- SOC 2 Type II readiness
- OWASP Top 10 mitigations verified
- Penetration testing quarterly
- Secrets management via environment variables (zero hardcoded credentials)
- IP allowlisting for admin operations
- Session hijacking prevention (token rotation, device fingerprinting)

#### NFR-3: Reliability & Availability
- 99.9% uptime SLA (< 8.76 hours downtime/year)
- Automated failover for database
- Zero data loss guarantee for completed transactions
- Graceful degradation: POS functional in offline mode
- Automated backup every 6 hours with point-in-time recovery
- Disaster recovery plan with < 4 hour RTO

#### NFR-4: Scalability
- Horizontal scaling for API layer
- Database connection pooling (PgBouncer or Supabase pooler)
- CDN for static assets and product images
- Support growth from 10 to 10,000 outlets without architecture changes
- Database partitioning strategy for orders table (by date)
- Archive strategy for data > 2 years old

#### NFR-5: Accessibility
- WCAG 2.1 AA compliance
- Full keyboard navigation
- Screen reader support with ARIA live regions
- High contrast mode option
- Configurable font size
- Focus trap in modal dialogs
- Color-blind friendly indicators (not color-only)

#### NFR-6: Observability
- Structured logging with correlation IDs
- Application performance monitoring (APM)
- Real-time error tracking (Sentry or equivalent)
- Custom metrics dashboard (order throughput, payment success rate, API latency)
- Alerting for anomalies (spike in errors, payment failures, latency)

## Success Criteria

| Metric | Current | Target | Measurement |
|--------|---------|--------|-------------|
| POS page load time | ~4s | < 2s | Lighthouse Performance Score > 80 |
| Order creation latency | ~2s | < 500ms | API response time P95 |
| Payment success rate | Unknown | > 99.5% | Payment gateway analytics |
| Uptime | No SLA | 99.9% | Monitoring dashboard |
| Cart recovery after crash | 0% | 100% | QA test: kill tab, reopen |
| Accessibility score | ~40% | WCAG 2.1 AA | Axe audit, 0 critical violations |
| Security audit pass | Not tested | SOC 2 ready | Third-party pen test report |
| Offline order capability | None | Full offline POS | QA test: disconnect, create order, reconnect |
| Concurrent terminals | ~5 | 50 per outlet | Load test with k6 or Artillery |
| Held order completion | 0% (mocked) | 100% functional | E2E test suite |
| Split bill completion | 0% (stub) | 100% functional | E2E test suite |

## Constraints & Assumptions

### Constraints
- Must maintain backward compatibility with existing outlet data (zero-downtime migration)
- Supabase as primary database platform (no migration to self-hosted PostgreSQL in this phase)
- Budget for third-party services: Razorpay, Sentry, monitoring tools
- Must support Chrome 90+, Safari 15+, Edge 90+ (no IE support)
- Thermal printer compatibility must be maintained (80mm receipt format)

### Assumptions
- Enterprise customers will provide their own SSO identity provider
- Razorpay (or equivalent) will remain the primary payment gateway for India market
- Supabase free/pro tier sufficient for initial enterprise pilots; scale tier for production
- Enterprise customers have reliable internet (offline mode is backup, not primary)
- Staff will be trained on new features (no need for zero-training onboarding)

## Out of Scope

- **Mobile native apps** — Web-first approach; native apps are a separate initiative
- **Self-hosted deployment** — Cloud-only for this phase; on-premises is future work
- **AI-powered recommendations** — Menu suggestions, demand forecasting are future phase
- **Hardware POS terminals** — Software-only; dedicated POS hardware integration is separate
- **Accounting software integration** — Tally, QuickBooks integration is a separate PRD
- **White-labeling** — Custom branding per licensee is a future phase
- **Marketplace/app store** — Plugin ecosystem for third-party extensions is future

## Dependencies

### External Dependencies
- **Razorpay/Stripe** — Payment gateway webhooks and SDK updates
- **Supabase** — Edge Functions availability, Realtime stability, RLS performance
- **Swiggy/Zomato APIs** — Aggregator integration depends on their API access approval
- **SSO Provider** — Enterprise customer must provide SAML/OIDC metadata

### Internal Dependencies
- **KDS Epic completion** — Current KDS implementation must be stable before POS upgrades touch order flow
- **Database migration plan** — Schema changes must be planned for zero-downtime deployment
- **CI/CD pipeline** — Automated testing and deployment infrastructure required before enterprise release
- **Design system** — Consistent component library needed for accessibility and theming work

## Technical Architecture Changes

### Database Schema Additions
```
NEW TABLES:
- payment_transactions (full payment lifecycle with gateway references)
- refunds (linked to payment_transactions, approval workflow)
- held_orders (database-backed hold/recall)
- loyalty_points (earn/burn ledger)
- customer_tiers (tier definitions and rules)
- customer_preferences (dietary, allergens, favorites)
- delivery_addresses (geocoded customer addresses)
- delivery_assignments (driver/partner tracking)
- menu_schedules (time-based menu availability)
- combo_deals (bundle pricing rules)
- allergen_info (product allergen mapping)
- audit_logs_v2 (immutable, comprehensive action logging)
- sessions (server-managed session tracking)
- api_keys (per-outlet API key management)
- feature_flags (per-outlet feature toggles)
- floor_plans (table layout JSON)
- reservations (time-slot based table booking)
- waitlist (queue management)
- notification_log (SMS/WhatsApp/email history)
- report_schedules (automated report configuration)

MODIFIED TABLES:
- orders: Add tip_amount, split_group_id, terminal_id, offline_id columns
- order_items: Add allergen_flags, combo_deal_id columns
- customers: Add tier_id, loyalty_points, preferences JSONB, communication_consent
- staff: Add sso_id, mfa_enabled, session_limit, last_active_at columns
- outlets: Add timezone, currency, locale, feature_flags JSONB columns
- products: Add allergens[], nutritional_info JSONB, schedule_id columns
```

### API Layer Architecture
```
Client (Next.js) → API Gateway (Edge Functions / Express)
                      ├── Auth Middleware (JWT + RBAC)
                      ├── Rate Limiter
                      ├── Request Validator
                      ├── Audit Logger
                      └── Business Logic → PostgreSQL (Supabase)
```

### Frontend Architecture Changes
- Migrate state management to Zustand or Redux Toolkit (replace prop drilling)
- Add IndexedDB layer for offline persistence (Dexie.js)
- Implement i18n with next-intl or react-i18next
- Break down `page.tsx` (770 lines) into feature-based modules
- Add comprehensive error boundaries with retry capability
- Implement service worker for offline caching

## Implementation Phases

### Phase 1: Foundation (Security & Reliability)
- Backend API layer implementation
- Authentication overhaul (JWT + refresh tokens)
- Payment verification (webhook handling)
- Comprehensive audit logging
- Cart persistence (IndexedDB)
- Offline order queue for POS
- Error handling improvement

### Phase 2: Feature Completion
- Held orders (real implementation)
- Split billing (complete)
- Tip support
- Table management enhancement
- Customer loyalty system
- Advanced menu management (scheduling, combos, allergens)

### Phase 3: Enterprise Features
- SSO integration (SAML/OIDC)
- Multi-language support
- Cross-outlet analytics dashboard
- Delivery & aggregator integration
- Automated reporting
- WCAG 2.1 AA accessibility

### Phase 4: Scale & Polish
- Performance optimization (< 2s load, < 500ms orders)
- Load testing and horizontal scaling
- SOC 2 Type II preparation
- Penetration testing
- Documentation and training materials
- White-label preparation
