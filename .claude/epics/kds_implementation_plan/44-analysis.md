---
issue: 44
epic: kds_implementation_plan
analyzed: 2026-02-15T13:14:20Z
approach: single-stream
---

# Issue #44 Analysis: Batch Operations & Communication

## Approach
Single agent implementation - multi-select + comment system.

## Stream A: Batch & Communication Implementation

### Scope
- Multi-select mode with checkboxes
- Batch bump/priority/print operations
- Order comment system with @mentions
- Quick reply templates
- Real-time comment notifications

### Files to Create
- `migrations/add_order_comments_table.sql` - Database schema
- `app/components/kds/KdsBatchActions.tsx` - Batch action toolbar
- `app/components/kds/KdsOrderComments.tsx` - Comment modal
- `app/components/kds/CommentNotification.tsx` - Toast notifications

### Files to Modify
- `app/components/kds/KdsOrderCard.tsx` - Add checkbox
- `app/kds-display/page.tsx` - Multi-select state + batch handlers
- `app/lib/kds-socket-context.tsx` - Subscribe to comment events
- `app/lib/api.ts` - Add comment functions

### Dependencies
- Task #38 completed ✅ (outlet context)
- Toast library (react-hot-toast or similar)

### Estimated Effort
16 hours (2h migration + 3h multi-select + 3h batch + 2h comments DB + 4h comments UI + 2h realtime + 2h test)

### Success Criteria
- Multi-select with checkboxes
- Batch bump/priority/print works
- Comment system functional
- @mentions parse and notify
- Quick replies work
- Real-time notifications

## Coordination
No conflicts - independent feature set
