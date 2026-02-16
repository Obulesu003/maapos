---
stream: Core API Layer (Products, Modifiers, Categories, Tables, Staff)
agent: stream-B
started: 2026-02-15T18:15:00Z
status: completed
completed: 2026-02-15T18:31:49Z
---

## Completed

- Products Edge Function (`supabase/functions/products/index.ts`)
  - GET / — List products with category joins, modifier groups, outlet isolation
  - POST / — Create product with duplicate name check, category validation, manager+ role
  - PUT /:id — Update product fields, price/category validation, manager+ role
  - DELETE /:id — Soft delete (archive), manager+ role

- Modifiers Edge Function (`supabase/functions/modifiers/index.ts`)
  - GET / — List all modifier groups with nested options for outlet
  - POST /groups — Create modifier group (name, min_select, max_select)
  - POST /options — Add option to group with price, outlet ownership check
  - POST /link — Link modifier group to product with duplicate link prevention
  - GET /product/:id — Get modifiers for a specific product

- Categories Edge Function (`supabase/functions/categories/index.ts`)
  - GET / — List categories sorted by sort_order
  - POST / — Create category with duplicate name check, manager+ role
  - PUT /:id — Update category fields, manager+ role
  - DELETE /:id — Soft delete (deactivate + unlink products), manager+ role

- Tables Edge Function (`supabase/functions/tables/index.ts`)
  - GET / — List tables with current status for outlet
  - PUT /:id/status — Update status (vacant/occupied/reserved/dirty), auto-clear order on vacant

- Staff Edge Function (`supabase/functions/staff/index.ts`)
  - GET / — List staff for outlet
  - POST / — Create staff member with PIN/phone uniqueness checks, admin role required
  - PUT /:id — Update staff details with PIN/phone collision prevention, admin role required

## Key Design Decisions

- All functions use `withAuth()` wrapper from `_shared/auth.ts` for JWT verification
- All queries filter by `outlet_id` from JWT claims for multi-tenant isolation
- Role-based access: Products/Categories/Modifiers require `manager+`, Staff requires `admin+`
- Soft deletes preferred over hard deletes (archive flag or deactivation)
- Duplicate detection on names/phones/PINs within outlet scope
- Response format: camelCase JSON (matching frontend expectations from existing api.ts)

## Working On
- Nothing — all work complete

## Blocked
- None
