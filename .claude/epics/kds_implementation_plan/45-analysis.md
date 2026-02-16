---
issue: 45
epic: kds_implementation_plan
analyzed: 2026-02-15T13:38:44Z
approach: single-stream
---

# Issue #45 Analysis: Real-Time Analytics Dashboard

## Approach
Single agent implementation - analytics backend + dashboard UI.

## Stream A: Analytics Implementation

### Scope
- Create materialized view for pre-computed analytics
- Implement RPC function for analytics queries
- Build dashboard UI with live charts
- Add real-time updates (30s refresh)
- Replace hardcoded 98% efficiency with real calculations

### Files to Create
- `migrations/add_analytics_materialized_view.sql` - Database schema
- `supabase/functions/get_kds_analytics.sql` - RPC function
- `app/kds-analytics/page.tsx` - Dashboard UI (update existing)

### Files to Modify
- `app/lib/api.ts` - Add getKdsAnalytics() function
- `types/kds.ts` - Add KdsAnalytics interface

### Dependencies
- Task #38 (Multi-tenancy) ✅ DONE - outlet filtering
- Task #43 (Kitchen Timers) ✅ DONE - generates analytics data
- recharts library (may need to install)
- pg_cron for auto-refresh (optional)

### Estimated Effort
16 hours (3h DB + 2h RPC + 2h API + 6h UI + 2h live + 1h test)

### Success Criteria
- Materialized view created and refreshing
- Analytics RPC function working
- Efficiency calculated accurately
- Hourly heatmap showing volume
- Station comparison showing load
- Live updates every 30s
- Dashboard loads <2s

## Integration Notes
- Will complete the report export functionality from #46
- Unlocks full alert system metrics from #46
- Provides data-driven insights for managers

## Coordination
No conflicts - all dependencies satisfied
