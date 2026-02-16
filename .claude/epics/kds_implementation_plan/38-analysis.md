---
issue: 38
created: 2026-02-15T11:06:09Z
status: ready
---

# Issue #38 Analysis: Multi-tenancy Foundation

## Overview
Critical foundation task to remove hardcoded outlet IDs and implement proper multi-tenancy. This is a **sequential task** due to dependencies between components, but can be broken into logical streams.

## Work Streams

### Stream A: Database Migration (MUST GO FIRST)
**Agent:** Bash
**Estimated:** 2-3h
**Status:** Can start immediately

**Scope:**
- Create and apply database migration
- Add outlet_id columns to tables
- Add indexes for performance
- Enable RLS policies
- Verify outlets table exists

**Files:**
- Create new migration file in database migrations directory
- SQL schema changes

**Deliverables:**
- Migration script created
- Migration applied to dev database
- RLS policies active
- Verification query confirms setup

**Dependencies:** None (first stream)

---

### Stream B: Auth System Enhancement
**Agent:** general-purpose
**Estimated:** 2-3h
**Status:** Starts after Stream A completes

**Scope:**
- Extend AuthContext with outlet support
- Add outlet selector to login UI
- Store outlet selection in localStorage
- Ensure JWT includes outlet_id

**Files:**
- `apps/web_dashboard/app/lib/auth-context.tsx`
- `apps/web_dashboard/app/login/page.tsx`

**Deliverables:**
- Auth context includes `currentOutlet` state
- Login page has outlet selector dropdown
- Outlet persisted in localStorage
- Helper function `getOutletIdFromAuth()` available

**Dependencies:**
- Stream A (needs outlets table)

---

### Stream C: API Layer Updates
**Agent:** general-purpose
**Estimated:** 3-4h
**Status:** Starts after Stream B completes

**Scope:**
- Add outlet filtering to all KDS API functions
- Update `getKdsOrders()`, `getStations()`, `getProducts()`
- Add outlet parameter to Supabase queries
- Handle missing outlet context gracefully

**Files:**
- `apps/web_dashboard/app/lib/api.ts`

**Deliverables:**
- All KDS functions accept/use outlet context
- Queries include `.eq('outlet_id', outletId)` filter
- Error handling for missing outlet
- TypeScript types updated

**Dependencies:**
- Stream B (needs `getOutletIdFromAuth()` helper)

---

### Stream D: Component Updates
**Agent:** general-purpose
**Estimated:** 3-4h
**Status:** Starts after Stream C completes

**Scope:**
- Remove hardcoded outlet IDs from components
- Add AuthCheck wrappers where needed
- Update socket subscriptions to filter by outlet
- Verify no hardcoded UUIDs remain

**Files:**
- `apps/web_dashboard/app/kds-manage/page.tsx` (remove line 78)
- `apps/web_dashboard/app/kds-display/page.tsx` (add AuthCheck)
- `apps/web_dashboard/app/lib/kds-socket-context.tsx` (filter subscriptions)

**Deliverables:**
- Zero hardcoded `11111111-1111-1111-1111-111111111111` in codebase
- AuthCheck wrapper on KDS display
- Socket filters include outlet
- Grep verification passes

**Dependencies:**
- Stream C (needs updated API functions)

---

## Execution Strategy

**Sequential Execution Required:**
```
Stream A (DB) → Stream B (Auth) → Stream C (API) → Stream D (Components)
```

**Rationale:**
- Each stream depends on previous completion
- Cannot parallelize due to tight coupling
- Database must be ready before auth
- Auth must provide context before API
- API must be updated before components

**Total Estimated Time:** 10-14h (within 12h estimate)

## Coordination Notes

Since this is sequential work:
- One agent at a time
- Each stream must fully complete before next starts
- Use frequent commits per stream
- Mark stream as completed before starting next

## Verification Checklist

After all streams complete:
- [ ] `grep -r "11111111-1111-1111-1111-111111111111" apps/` returns nothing
- [ ] Login page shows outlet selector
- [ ] KDS displays only orders for selected outlet
- [ ] Switching outlets changes visible data
- [ ] RLS policies block cross-outlet access

## Rollback Plan

If issues arise:
1. **Stream A:** Drop migration, restore schema
2. **Stream B:** Revert auth changes, use default outlet
3. **Stream C:** Add outlet parameter as optional
4. **Stream D:** Keep hardcoded IDs temporarily

## Notes

- This is a **critical blocker** - no other tasks can start until complete
- Focus on correctness over speed
- Test multi-tenant isolation thoroughly
- Document outlet setup process for deployments
