---
issue: 40
stream: Recall System Implementation
agent: general-purpose
started: 2026-02-15T12:56:59Z
status: in_progress
---

# Stream A: Recall System Implementation

## Scope
- Create database migration for order_events table
- Implement RPC function for recall history
- Add API layer functions (getKdsHistory, recallOrder)
- Wire up frontend components

## Files to Create
- `migrations/add_order_events_table.sql`
- `supabase/functions/get_kds_history.sql`

## Files to Modify
- `app/lib/api.ts`
- `app/kds-display/page.tsx`
- `app/lib/useKdsReducer.ts`
- `app/components/kds/KdsRecallPanel.tsx`

## Progress
- Starting recall system implementation
