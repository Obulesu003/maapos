---
issue: 40
epic: kds_implementation_plan
analyzed: 2026-02-15T12:56:59Z
approach: single-stream
---

# Issue #40 Analysis: Complete Recall System

## Approach
Single agent implementation - backend + frontend feature.

## Stream A: Recall System Implementation

### Scope
- Create database migration for order_events table
- Implement RPC function for recall history
- Add API layer functions (getKdsHistory, recallOrder)
- Wire up frontend components

### Files to Create
- `migrations/add_order_events_table.sql` - Database schema
- `supabase/functions/get_kds_history.sql` - RPC function

### Files to Modify
- `app/lib/api.ts` - Add getKdsHistory() and recallOrder()
- `app/kds-display/page.tsx` - Fix line 87 empty array
- `app/lib/useKdsReducer.ts` - Add RECALL_ORDER action
- `app/components/kds/KdsRecallPanel.tsx` - Add reason dropdown + confirmation

### Estimated Effort
9 hours (1h migration + 2h RPC + 2h API + 3h UI + 1h test)

### Success Criteria
- Recall panel shows last 20 completed orders
- Orders can be recalled with reason
- Recalled orders reappear with "RECALLED" badge
- Audit events logged correctly
- Manual testing passes

## Dependencies
None - independent feature

## Coordination
No conflicts with #39 or #41 - different file sets
