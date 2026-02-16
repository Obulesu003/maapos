---
issue: 38
stream: API Layer Updates
agent: general-purpose
started: 2026-02-15T11:25:23Z
status: in_progress
---

# Stream C: API Layer Updates

## Scope
- Add outlet filtering to all KDS API functions
- Update getKdsOrders(), getStations(), getProducts()
- Use getOutletIdFromAuth() helper from Stream B
- Add .eq('outlet_id', outletId) to all Supabase queries
- Handle missing outlet context gracefully

## Files
- apps/web_dashboard/app/lib/api.ts

## Progress
- Starting API layer updates
- Database migration (Stream A) completed
- Auth system (Stream B) completed - getOutletIdFromAuth() available
