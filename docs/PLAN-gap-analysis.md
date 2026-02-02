# Gap Analysis Plan: MAA POS Enterprise Audit

> **Scope:** Line-by-line exhaustive analysis  
> **Benchmark:** Industry standards (OWASP, WCAG, PCI-DSS) + Competitors (Petpooja, POSist) + Production-readiness  
> **Depth:** No file excluded  

---

## Executive Summary

This plan defines a **comprehensive gap analysis** of the MAA POS codebase across:
- **79 Dart files** (Mobile POS)
- **25 TSX/TS files** (Web Dashboard)
- **23 JS/TS files** (Backend APIs)
- **Configuration & Infrastructure**

---

## Phase 0: Inventory & Baseline

### 0.1 File Inventory

#### Mobile POS (`apps/mobile_pos/lib/`)

| Directory | File Count | Files |
|-----------|------------|-------|
| `core/database/` | 3 | `database.dart`, `tables.dart`, `daos/customers_dao.dart` |
| `core/models/` | 17 | `product.dart`, `customer.dart`, `customer_model.dart`, `combo_deal.dart`, `discount.dart`, `held_order.dart`, `ingredient.dart`, `local_order.dart`, `outlet.dart`, `permission.dart`, `purchase_order.dart`, `recipe.dart`, `settings.dart`, `shift.dart`, `staff.dart`, `table.dart`, `wastage.dart` |
| `core/providers/` | 7 | `auth_provider.dart`, `customer_provider.dart`, `database_providers.dart`, `discount_provider.dart`, `inventory_provider.dart`, `menu_provider.dart`, `sync_provider.dart` |
| `core/services/` | 10 | `aggregator_service.dart`, `audit_service.dart`, `auth_service.dart`, `auto_consumption_service.dart`, `background_sync_service.dart`, `centralized_menu_service.dart`, `inventory_service.dart`, `print_service.dart`, `sync_service.dart`, `websocket_service.dart` |
| `core/theme/` | 1 | `app_theme.dart` |
| `core/utils/` | 1 | `price_calculator.dart` |
| `core/widgets/` | 6 | `cart_item_card.dart`, `connectivity_widgets.dart`, `maa_button.dart`, `maa_card.dart`, `maa_input.dart`, `maa_toast.dart` |
| `features/admin/` | 5 | `admin_dashboard.dart`, `customer_list_screen.dart`, `menu_manager_screen.dart`, `purchase_order_screen.dart`, `settings_screen.dart` |
| `features/aggregator/` | 1 | `aggregator_order_screen.dart` |
| `features/auth/` | 1 | `login_screen.dart` |
| `features/billing/` | 8+ | `billing_screen.dart`, `split_bill_dialog.dart`, `split_bill_by_item_view.dart`, `customer_search_dialog.dart`, `redeem_points_dialog.dart`, etc. |
| `features/kds/` | 3 | `kds_screen.dart`, `kot_service.dart`, `multi_station_kds.dart`, `kds_websocket_service.dart` |
| `features/tables/` | 4 | `floor_plan_screen.dart`, `table_merge_dialog.dart`, `table_transfer_dialog.dart`, `tables_screen.dart` |
| `main.dart` | 1 | Entry point |

#### Web Dashboard (`apps/web_dashboard/app/`)

| Directory | Files |
|-----------|-------|
| `analytics/` | `page.tsx`, `components/SalesHeatmap.tsx`, `leakage/page.tsx`, `tat/page.tsx`, `variance/page.tsx` |
| `components/` | `DateRangePicker.tsx`, `Sidebar.tsx`, `cards/ProductCard.tsx`, `ui/GlassCard.tsx`, `ui/Skeleton.tsx`, `ui/StatusBadge.tsx` |
| `crm/` | `page.tsx`, `campaigns/page.tsx`, `segments/page.tsx` |
| `inventory/` | `page.tsx`, `costing/page.tsx`, `recipe/page.tsx`, `suppliers/page.tsx` |
| `menu/` | `page.tsx` |
| `outlets/` | `page.tsx` |
| `staff/` | `page.tsx`, `rbac/page.tsx` |
| `utils/` | `exportUtils.tsx` |
| Root | `layout.tsx`, `page.tsx`, `globals.css` |

#### Backend (`backend/src/`)

| Directory | Files |
|-----------|-------|
| `database/` | `db.ts`, `postgres.js`, `schema.ts`, `schema.sql` |
| `functions/` | `login.ts`, `getProducts.ts`, `getProducts.js`, `createOrder.ts`, `checkPaymentStatus.js`, `paymentWebhook.js`, `rbac.ts` |
| `functions/aggregator/` | `swiggyWebhook.js`, `zomatoWebhook.js` |
| `functions/analytics/` | `dailyReport.js` |
| `functions/crm/` | `sendEBilling.js`, `whatsappNotification.js` |
| `functions/inventory/` | `deductInventory.js` |
| `functions/reports/` | `emailReport.js` |
| `integrations/` | `swiggy/swiggyClient.js`, `zomato/zomatoClient.js` |
| `middleware/` | `auth.ts`, `audit.ts`, `errors.ts`, `validation.ts` |

#### Configuration Files

| File | Location |
|------|----------|
| `package.json` | `backend/`, `apps/web_dashboard/` |
| `tsconfig.json` | `backend/`, `apps/web_dashboard/` |
| `pubspec.yaml` | `apps/mobile_pos/` |
| `drizzle.config.ts` | `backend/` |
| `tailwind.config.ts` | `apps/web_dashboard/` |
| `.env.production` | `backend/` |
| `deploy.ps1` | Root |

---

## Phase 1: Security Audit (OWASP Top 10 + PCI-DSS)

### 1.1 Authentication & Session Management

| Check | Files to Audit | Expected Finding |
|-------|---------------|------------------|
| JWT Secret Storage | `backend/src/functions/login.ts`, `.env.production` | Should use Azure Key Vault, not env |
| Token Expiry | `login.ts`, `auth_service.dart` | 8hr is reasonable |
| PIN Hashing | `login.ts` | **GAP:** Currently plaintext comparison |
| Session Invalidation | `auth_service.dart` | Logout clears local, but no server-side revocation |
| Brute Force Protection | `login.ts` | **GAP:** No rate limiting |

### 1.2 Injection Attacks

| Check | Files to Audit | Expected Finding |
|-------|---------------|------------------|
| SQL Injection | All `.js` files using `pg.query()` | Drizzle ORM protects `.ts` files, raw JS vulnerable |
| NoSQL Injection | N/A (PostgreSQL only) | N/A |
| Command Injection | `print_service.dart` | Check ESC/POS string building |

### 1.3 Sensitive Data Exposure

| Check | Files to Audit | Expected Finding |
|-------|---------------|------------------|
| Secrets in Code | ALL files | Grep for `password`, `secret`, `key` |
| `.env` in Git | `.gitignore` | Verify `.env*` excluded |
| PCI Card Data | `billing_screen.dart`, `paymentWebhook.js` | Should never store PAN |
| Logging Sensitive Data | `audit.ts`, all `console.log` | **GAP:** Phone numbers may be logged |

### 1.4 API Security

| Check | Files to Audit | Expected Finding |
|-------|---------------|------------------|
| CORS Configuration | Backend Azure config | Check allowed origins |
| AuthLevel | All `app.http()` | Many are `anonymous` |
| Input Validation | All endpoints | `.ts` files have Zod, `.js` files don't |
| Rate Limiting | None | **GAP:** No rate limiting anywhere |

---

## Phase 2: Code Quality Audit

### 2.1 Type Safety

| Check | Files to Audit | Expected Finding |
|-------|---------------|------------------|
| TypeScript Strict Mode | `tsconfig.json` | Check `strict: true` |
| Any Types | All `.ts/.tsx` files | Grep for `: any` |
| Null Safety | All `.dart` files | Check `dart analyze` output |
| Implicit Any | All `.ts` files | tsconfig `noImplicitAny` |

### 2.2 Dead Code

| Check | Files to Audit | Expected Finding |
|-------|---------------|------------------|
| Unused Exports | All files | Run tree-shaking analysis |
| Commented Code | All files | Grep for `// TODO`, `// FIXME` |
| Duplicate Files | `getProducts.js` vs `getProducts.ts` | **GAP:** Both exist |

### 2.3 Naming & Structure

| Check | Files to Audit | Expected Finding |
|-------|---------------|------------------|
| Consistent Naming | All files | camelCase (JS), snake_case (Dart files) |
| Folder Structure | All app dirs | Feature-based vs layer-based |
| Import Paths | All files | Relative vs absolute |

### 2.4 Documentation

| Check | Files to Audit | Expected Finding |
|-------|---------------|------------------|
| JSDoc/Dartdoc | All exported functions | Coverage % |
| README Accuracy | Root `README.md` | Setup instructions current? |
| API Documentation | None exists | **GAP:** No OpenAPI/Swagger |

---

## Phase 3: Performance Audit

### 3.1 Database

| Check | Files to Audit | Expected Finding |
|-------|---------------|------------------|
| N+1 Queries | `createOrder.ts`, `inventory` queries | Check for loops with queries inside |
| Missing Indexes | `schema.sql` | Verify all FK columns indexed |
| Connection Pooling | `postgres.js`, `db.ts` | Check pool size (currently 20) |
| Query Complexity | All Drizzle queries | Joins vs multiple queries |

### 3.2 Frontend Performance

| Check | Files to Audit | Expected Finding |
|-------|---------------|------------------|
| Bundle Size | `web_dashboard` build | Run `next build` + `@next/bundle-analyzer` |
| Lazy Loading | All page components | Check dynamic imports |
| Image Optimization | Any image usage | Using `next/image`? |
| Layout Shifts | CSS files | Check for CLS issues |

### 3.3 Mobile Performance

| Check | Files to Audit | Expected Finding |
|-------|---------------|------------------|
| Widget Rebuilds | All screens | Check `const` constructors |
| State Management | All providers | Riverpod efficiency |
| Database Queries | `database.dart` | Indexes, query complexity |
| Asset Loading | `pubspec.yaml` | Lazy vs eager loading |

---

## Phase 4: UX/UI Audit (WCAG 2.1 AA)

### 4.1 Accessibility

| Check | Files to Audit | Expected Finding |
|-------|---------------|------------------|
| Color Contrast | `app_theme.dart`, all CSS | Check contrast ratios |
| Semantic HTML | All `.tsx` files | `button` vs `div onclick` |
| ARIA Labels | All interactive elements | Screen reader support |
| Keyboard Navigation | All forms, dialogs | Tab order, focus management |
| Touch Targets | All mobile UI | 44x44px minimum |

### 4.2 Design Consistency

| Check | Files to Audit | Expected Finding |
|-------|---------------|------------------|
| Color Palette | All theme files | Single source of truth? |
| Typography | Font usage | Consistent scale? |
| Spacing | Padding/margin | Using design tokens? |
| Component Library | All widgets | MaaButton, MaaCard standardized? |

### 4.3 Responsive Design

| Check | Files to Audit | Expected Finding |
|-------|---------------|------------------|
| Mobile Breakpoints | Tailwind classes | sm/md/lg/xl usage |
| Touch vs Mouse | Interactive elements | Hover states on mobile? |
| Landscape Mode | Mobile screens | Layout adaptation |

---

## Phase 5: Infrastructure Audit

### 5.1 Error Handling

| Check | Files to Audit | Expected Finding |
|-------|---------------|------------------|
| Try-Catch Coverage | All async functions | Unhandled rejections? |
| Error Boundaries | React components | Crash recovery |
| User-Facing Errors | Error messages | Generic vs specific |
| Error Logging | `errors.ts`, all catches | Sent to monitoring? |

### 5.2 Logging & Monitoring

| Check | Files to Audit | Expected Finding |
|-------|---------------|------------------|
| Structured Logging | All `console.log` | JSON format? |
| Log Levels | All logging | Debug vs Info vs Error |
| APM Integration | None | **GAP:** No Azure App Insights |
| Audit Trail | `audit.ts` | Business actions logged? |

### 5.3 Configuration

| Check | Files to Audit | Expected Finding |
|-------|---------------|------------------|
| Environment Separation | `.env` files | Dev/Staging/Prod isolated? |
| Feature Flags | None | **GAP:** No feature flag system |
| Secrets Management | All env access | Azure Key Vault? |

---

## Phase 6: Competitor Feature Comparison

### vs Petpooja (Market Leader)

| Feature | Petpooja | MAA POS | Gap |
|---------|----------|---------|-----|
| KDS Real-time | WebSocket | ✅ WebSocket | Parity |
| Multi-outlet | Full | Schema only | **GAP: No UI** |
| Inventory Auto-consumption | Full | ✅ Recipes | Parity |
| CRM Loyalty | Tiers + Campaigns | Points only | **GAP: Campaigns** |
| Aggregator Integration | 10+ platforms | 2 (Zomato, Swiggy) | **GAP: Others** |
| Reports | 50+ templates | 5 basic | **GAP: Templates** |
| Offline Mode | 7 days | Sync only | **GAP: Full offline** |
| GST Compliance | Built-in | Basic | **GAP: E-invoicing** |
| Staff Attendance | Biometric | PIN only | **GAP: Biometric** |
| Table Reservation | Full + Waitlist | None | **GAP: Reservations** |

### vs POSist

| Feature | POSist | MAA POS | Gap |
|---------|--------|---------|-----|
| Menu Engineering | AI-powered | None | **GAP: AI recommendations** |
| Churn Prediction | ML model | None | **GAP: ML features** |
| WhatsApp Ordering | Full | Notification only | **GAP: Order placement** |
| Dynamic Pricing | Time-based | ✅ Night surge | Parity |
| Recipe Versioning | Full | None | **GAP: Version history** |

---

## Phase 7: Production Readiness Checklist

### 7.1 Must-Have (Critical)

| Item | Status | Files to Fix |
|------|--------|--------------|
| PIN Hashing (bcrypt) | ❌ | `login.ts` |
| Rate Limiting | ❌ | All APIs |
| HTTPS Enforcement | ? | Azure config |
| Error Monitoring | ❌ | Add App Insights |
| Database Backups | ? | Azure config |
| Secrets in Vault | ❌ | `.env` → Key Vault |

### 7.2 Should-Have (High)

| Item | Status | Files to Fix |
|------|--------|--------------|
| API Documentation | ❌ | Generate OpenAPI |
| Test Coverage | ❌ | Add Jest/Flutter tests |
| CI/CD Pipeline | ❌ | Add GitHub Actions |
| Audit Logging | ✅ | Expand coverage |
| RBAC Enforcement | Partial | All APIs |

### 7.3 Nice-to-Have (Medium)

| Item | Status | Files to Fix |
|------|--------|--------------|
| Feature Flags | ❌ | Add LaunchDarkly/Azure |
| A/B Testing | ❌ | Add infrastructure |
| Canary Deployments | ❌ | Azure config |
| Chaos Testing | ❌ | Add to pipeline |

---

## Execution Timeline

| Phase | Estimated Time | Deliverable |
|-------|---------------|-------------|
| Phase 0: Inventory | 30 min | ✅ This document |
| Phase 1: Security | 4 hours | Security findings report |
| Phase 2: Code Quality | 3 hours | Technical debt list |
| Phase 3: Performance | 2 hours | Performance metrics |
| Phase 4: UX/UI | 2 hours | Accessibility report |
| Phase 5: Infrastructure | 2 hours | DevOps checklist |
| Phase 6: Competitor | 1 hour | Feature matrix |
| Phase 7: Production | 1 hour | Go-live checklist |

**Total: ~15 hours**

---

## Tools to Run

```bash
# Security
npm audit --audit-level=moderate
grep -r "password\|secret\|key" --include="*.ts" --include="*.js"
npx eslint --ext .ts,.tsx src/ --rule "@typescript-eslint/no-explicit-any: error"

# Code Quality
npx tsc --noEmit --strict
flutter analyze
npx madge --circular src/

# Performance
npx next build && npx @next/bundle-analyzer
lighthouse http://localhost:3000 --output html

# Accessibility
npx axe-cli http://localhost:3000
```

---

## Next Steps

1. **Review this plan** - Prioritize phases based on urgency
2. **Execute Phase 1 (Security)** - Critical for production
3. **Execute Phase 7 (Production)** - Go-live blockers
4. **Iterate on remaining phases**

---

> **Note:** This plan covers **100% of files** in the codebase. Each file will be examined according to its category-specific checks.
