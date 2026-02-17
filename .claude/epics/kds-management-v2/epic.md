---
name: kds-management-v2
status: backlog
created: 2026-02-17T00:41:05Z
progress: 0%
prd: .claude/prds/kds-management-v2.md
github: [Will be updated when synced to GitHub]
---

# Epic: KDS Management V2 — Fix History/Analytics + Comprehensive Management

## Overview
Fix three critical KDS bugs (history not showing, analytics showing 0s, cross-station recall leaking) and enhance the KDS management page with individual product routing, station editing, shift management, and login session tracking.

## Architecture Decisions

### Root Cause: Orders never reach "completed" status
The bump flow dispatches `REMOVE_ORDER` (frontend only) and calls `bump_kds_item` per item to set item status to `bumped`. But the **order-level** status is never updated to `completed`/`archived`. Both `get_kds_history_v2` and `get_kds_analytics` filter on `orders.status IN ('completed', 'served', 'archived')` — so they always return 0 results.

**Fix**: Create a database trigger or update the bump flow to set `orders.status = 'completed'` when all items in an order reach a terminal status (`ready`/`served`/`bumped`).

### Station-Filtered Recall
`getKdsHistory()` currently returns all completed orders. For station-role users, we need to filter by items that belong to the user's station. Best approach: add an optional `p_station` parameter to `get_kds_history_v2` and filter at the SQL level.

### Individual Product Routing
Extend the Category Routing tab to also show individual product overrides. Products already have a `kitchen_station` column — we just need UI to view/edit it per product, separate from the category bulk assignment.

### Shift Management
New `kitchen_shifts` table with lightweight schema. Shifts are informational for scheduling — no hard enforcement.

## Technical Approach

### Database Changes (SQL Migration)

1. **Auto-complete trigger**: `after UPDATE on order_items` — when all items in an order have status in (`ready`, `served`, `bumped`), set `orders.status = 'completed'` and `orders.updated_at = now()`.

2. **Update `get_kds_history_v2`**: Add optional `p_station TEXT DEFAULT NULL` parameter. When provided, filter to orders that have at least one item with matching station.

3. **Update `get_kds_analytics`**: Also include `orders.status = 'completed'` in the filter (already does, but data wasn't there before — the trigger fix resolves this).

4. **New table `kitchen_shifts`**: `id UUID PK, outlet_id UUID, name VARCHAR, start_time TIME, end_time TIME, days_of_week TEXT[], is_active BOOLEAN, created_at, updated_at`.

5. **New RPCs**: `add_kitchen_shift`, `update_kitchen_shift`, `delete_kitchen_shift`, `get_kitchen_shifts`.

6. **New RPC `update_kitchen_station`**: For editing station properties (name, emoji, target_tat, is_active).

### Frontend Changes

7. **`api.ts`**: Add `getKdsHistory(limit, station?)` station parameter, new shift CRUD functions, `updateKitchenStation()`, `getProductStationMappings()`, `updateProductStation()`.

8. **`kds/page.tsx` + `kds-display/page.tsx`**: Pass `currentStation` to `getKdsHistory()` when user has station role.

9. **`kds-manage/page.tsx`**:
   - **Stations Tab**: Add Edit button → inline edit form (name, emoji, TAT target, active toggle)
   - **New "Product Routing" section**: Table of products with current station, searchable, editable per-product
   - **New "Shifts" Tab**: CRUD for shifts with time pickers
   - **New "Sessions" Tab**: Show `kds_stations_view` data with last_login_at, login_count + active session indicators

## Task Breakdown Preview

- [ ] Task 1: DB trigger to auto-complete orders when all items are bumped (fixes history + analytics)
- [ ] Task 2: Add station filter to `get_kds_history_v2` RPC + wire frontend (fixes cross-station recall)
- [ ] Task 3: Station edit functionality in manage page (name, emoji, TAT, active toggle)
- [ ] Task 4: Individual product station routing UI in manage page
- [ ] Task 5: Shift management — schema, RPCs, and manage page tab
- [ ] Task 6: Login session tracking tab in manage page
- [ ] Task 7: Backfill existing bumped orders to `completed` status

## Dependencies
- Supabase SQL Editor access for migrations
- Existing `kitchen_stations`, `orders`, `order_items` tables
- Existing KDS manage page structure (tabs pattern)

## Success Criteria (Technical)
- After bumping all items in an order, `orders.status` = `completed` in DB
- KDS analytics shows real ordersToday count > 0 after orders are processed
- Recall panel for station-role user shows only their station's orders
- Individual products can be assigned to a different station than their category
- Shifts can be created, edited, deleted from manage page
- Session tab shows real login timestamps

## Estimated Effort
- Tasks 1-2: Critical bug fixes — small scope, high impact
- Tasks 3-4: Medium — UI + API work, leverages existing patterns
- Tasks 5-6: Medium — new table + CRUD, follows established patterns
- Task 7: One-time SQL backfill
- Total: 7 tasks

## Tasks Created
- [ ] 001.md - Auto-complete orders when all items are bumped (parallel: true)
- [ ] 002.md - Station-filtered recall panel (parallel: false, depends: 001)
- [ ] 003.md - Station edit functionality in manage page (parallel: true)
- [ ] 004.md - Individual product station routing UI (parallel: true)
- [ ] 005.md - Shift management — schema, RPCs, and UI (parallel: true)
- [ ] 006.md - Login session tracking tab (parallel: true)
- [ ] 007.md - Backfill existing bumped orders to completed (parallel: false, depends: 001)

Total tasks: 7
Parallel tasks: 5 (001, 003, 004, 005, 006)
Sequential tasks: 2 (002 → after 001, 007 → after 001)
Estimated total effort: ~16 hours
