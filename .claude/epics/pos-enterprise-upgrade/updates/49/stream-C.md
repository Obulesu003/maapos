---
stream: Orders & Transactions API
agent: stream-c-specialist
started: 2026-02-15T18:15:48Z
status: in_progress
---

## Completed
- Created `supabase/functions/orders/index.ts` — Orders Edge Function with 6 routes
  - POST / (create order via create_order_with_inventory RPC, server-side tax/surcharge calc)
  - GET / (list orders with date/status/staff filters, outlet-scoped)
  - GET /kds (active KDS orders via get_active_shop_orders RPC, station filter)
  - PUT /kds/item (update KDS item status via bump_kds_item RPC)
  - GET /kds/history (KDS history via get_kds_history_v2 RPC)
  - POST /kds/recall (recall order via recall_kds_order RPC)
- Created `supabase/functions/customers/index.ts` — Customers Edge Function with 4 routes
  - GET /search?q= (search by phone/name, outlet-scoped)
  - POST / (upsert customer on phone conflict)
  - GET /:id/stats (customer statistics: visits, avg bill, time analysis)
  - GET /guest?phone= (guest profile lookup)
- Created `supabase/functions/shifts/index.ts` — Shifts Edge Function with 4 routes
  - GET /active (active shift for outlet)
  - POST /open (open shift with duplicate check)
  - POST /:id/close (close shift with status validation)
  - GET /history (shift history, outlet-scoped)

## Working On
- Committing all three Edge Functions

## Blocked
- None
