---
issue: 43
epic: kds_implementation_plan
analyzed: 2026-02-15T13:14:20Z
approach: single-stream
---

# Issue #43 Analysis: Kitchen Timer & Priority System

## Approach
Single agent implementation - timer alerts + priority management.

## Stream A: Timer & Priority Implementation

### Scope
- Add configurable TAT per station
- Visual/audio timer alerts at thresholds
- Drag-and-drop order reordering
- Rush mode toggle
- Auto-priority rules

### Files to Create
- `migrations/add_station_tat_and_priority.sql` - Database schema
- `app/components/kds/KdsTimerAlert.tsx` - Timer component with alerts
- `app/components/kds/DraggableOrderGrid.tsx` - Drag-drop grid
- `supabase/functions/auto_priority_trigger.sql` - Auto-priority logic

### Files to Modify
- `app/kds-manage/page.tsx` - Add TAT configuration
- `app/components/kds/KdsOrderCard.tsx` - Use timer alert + rush button
- `app/lib/api.ts` - Add toggleOrderRush()

### Dependencies
- Task #38 completed ✅ (outlet context)
- @dnd-kit packages to be installed
- Audio files (can use browser beep fallback)

### Estimated Effort
18 hours (1h migration + 2h config + 3h timer + 4h dnd + 2h rush + 2h auto + 2h audio + 2h test)

### Success Criteria
- TAT configurable per station
- Visual alerts (yellow/red/critical)
- Audio alerts at thresholds
- Drag-drop reordering works
- Rush toggle functional
- Auto-rush after 20min

## Coordination
No conflicts - independent feature set
