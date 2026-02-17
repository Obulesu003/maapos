---
name: kds-management-v2
description: Fix KDS history/analytics, station-isolated recall, and build comprehensive KDS management system with users, roles, shifts, and granular station assignment
status: backlog
created: 2026-02-17T00:41:05Z
---

# PRD: KDS Management System V2

## Problem Statement

### Current Bugs
1. **History panel not working** — The recall panel in KDS display calls `getKdsHistory()` which invokes `get_kds_history_v2` RPC. The RPC exists and returns data, but the history panel shows "No completed orders to recall" because the recalled orders aren't being filtered or displayed correctly.
2. **Analytics not showing data** — The KDS manage page calls `getKdsAnalytics()` RPC but shows 0s because there are no orders with status `completed`/`served`/`archived` in the database (orders flow through `pending` → `preparing` → `ready` → `served` → `bumped` but never reach `completed`/`archived`).
3. **Cross-station recall visibility** — When a station-role user opens the recall panel, they can see ALL completed orders from every station, not just their own station's orders.

### Missing Features
4. **KDS Management Dashboard** — The admin needs a comprehensive system to manage:
   - **Users & Logins**: Track who logs into which station, session history
   - **Roles**: Assign roles (admin/station/expo) with proper permissions
   - **Shifts**: Define and manage kitchen shifts (morning/afternoon/night)
   - **Station Assignment by Category**: Assign entire menu categories to stations (already partially built)
   - **Station Assignment by Individual Item**: Ability to override category-level assignment for specific products
   - **Station CRUD**: Create, edit, update, delete kitchen stations with all properties

## User Stories

### US-1: Working History/Recall
> As a cook, when I open the recall panel, I should see recently completed orders from MY station only, and be able to recall them back to active.

### US-2: Working Analytics
> As a kitchen manager, the KDS analytics tab should show real data — orders today, average TAT, station performance — based on actual order completion data.

### US-3: Station-Isolated Recall
> As a cook at the Hot station, when I open recall, I should only see orders that had items routed to the Hot station, not orders from Bar or Drinks.

### US-4: Individual Product Routing
> As a kitchen manager, I want to override the category-level station assignment for specific products. For example, a special item in the "Starters" category might need to go to the Bar instead of the default Hot station.

### US-5: Shift Management
> As an admin, I want to define shifts (e.g., Morning 6AM-2PM, Afternoon 2PM-10PM, Night 10PM-6AM) and optionally assign staff/stations to shifts for scheduling and analytics.

### US-6: Login/Session Tracking
> As an admin, I want to see which stations are currently logged in, who logged in when, and session history for accountability.

## Requirements

### FR-1: Fix History/Recall Data Flow
- Ensure `getKdsHistory()` returns orders that have been bumped/served
- The order status flow should properly set orders to a recallable state after all items are bumped
- Filter recalled orders by station when the user has station role

### FR-2: Fix Analytics Data
- Update `get_kds_analytics` RPC to include orders with status `served`/`bumped` in addition to `completed`/`archived`
- Or ensure the bump flow properly transitions order status to `completed`/`archived`

### FR-3: Station-Filtered Recall
- Pass current station to `getKdsHistory()` for filtering
- Station-role users only see orders containing items from their station
- Admin/expo roles see all orders in recall

### FR-4: Individual Product Station Assignment
- Add UI in KDS manage page to view and edit station assignment per product
- Show current station (inherited from category or individually set)
- Allow override at product level
- Search/filter products by name or category

### FR-5: Shift Management
- Database schema for shifts (name, start_time, end_time, days_of_week)
- CRUD UI for shifts in KDS manage page
- Optional: link shifts to station-user assignments

### FR-6: Enhanced Session Tracking
- Track login/logout events with timestamps
- Show active sessions in admin dashboard
- Session history with station, role, login time, duration

### FR-7: Station Edit/Update
- Current stations tab only has Add and Delete
- Add Edit functionality: rename station, change emoji, update TAT target, toggle active/inactive
- Reorder stations via drag or move up/down buttons

## Success Criteria
- Recall panel shows correct station-filtered history
- Analytics shows real data matching actual order counts
- Individual products can be assigned to different stations than their category default
- Shift management CRUD works end-to-end
- Session tracking shows real login data
