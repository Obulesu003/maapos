---
issue: 49
title: Backend API Layer & Auth Migration
streams: 5
created: 2026-02-15T17:32:29Z
---

# Analysis: Issue #49 - Backend API Layer & Auth Migration

## Stream A: Authentication & Security Layer
- **Scope:** Supabase Auth migration, JWT + refresh tokens, RBAC middleware, rate limiting
- **Files (Create):** supabase/functions/_shared/auth.ts, supabase/functions/_shared/validate.ts, supabase/functions/_shared/rate-limit.ts, supabase/functions/_shared/cors.ts, apps/web_dashboard/app/lib/auth-context-v2.tsx
- **Files (Modify):** apps/web_dashboard/app/lib/supabaseClient.ts
- **New Migration:** migrations/pos-enterprise/01_auth_migration.sql
- **Parallel:** YES — foundation, no file conflicts

## Stream B: Core API Layer (Products, Modifiers, Categories, Tables, Staff)
- **Scope:** Edge Functions for CRUD operations on products, modifiers, categories, tables, staff, discounts
- **Files (Create):** supabase/functions/products/index.ts, supabase/functions/modifiers/index.ts, supabase/functions/categories/index.ts, supabase/functions/tables/index.ts, supabase/functions/staff/index.ts
- **Parallel:** YES — independent file scope

## Stream C: Orders & Transactions API
- **Scope:** Order creation, KDS integration, guest management, shifts
- **Files (Create):** supabase/functions/orders/index.ts, supabase/functions/guests/index.ts, supabase/functions/shifts/index.ts
- **Parallel:** YES — independent file scope

## Stream D: Inventory & Analytics API
- **Scope:** Stock CRUD, variants, wastage, analytics, recipes
- **Files (Create):** supabase/functions/inventory/index.ts, supabase/functions/analytics/index.ts, supabase/functions/recipes/index.ts
- **Parallel:** YES — independent file scope

## Stream E: Frontend Integration
- **Scope:** Refactor api.ts to call Edge Functions, JWT token handling
- **Files (Modify):** apps/web_dashboard/app/lib/api.ts (rewrite), all components calling API
- **Files (Create):** apps/web_dashboard/app/lib/edge-api.ts
- **Parallel:** NO — must wait for Streams A-D
- **Deferred:** Will execute after other streams complete

## Dependency Graph
```
Stream A (Auth) ─┐
Stream B (Core)  ├──→ Stream E (Frontend Integration)
Stream C (Orders)┤
Stream D (Stock) ┘
```
