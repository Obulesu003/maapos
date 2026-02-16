---
name: kds
status: backlog
created: 2026-02-10T09:00:12Z

updated: 2026-02-10T14:40:04Z
prd: .claude/prds/kds.md
github: https://github.com/Obulesu003/maapos/issues/1
---

# Epic: Kitchen Display System — Full Rebuild

## Overview

Replace the non-functional KDS (stubbed API, mocked WebSocket) with a production-grade, real-time kitchen order management system. The implementation uses Socket.IO for real-time communication, a new `kitchen_stations` table for configurable stations, a complete KDS REST API, and a rebuilt frontend with three display modes (standard, tablet, TV).

**Key simplification decisions:**
- Leverage existing `orderItems.kotStatus` and `orderItems.kitchenStation` fields instead of creating new order tracking tables
- Use Socket.IO rooms to handle station-based filtering (no custom pub/sub)
- Keep the existing KDS page shell and glassmorphism design — rebuild internals, not aesthetics
- Combine KOT printing with the existing `react-to-print` library already in the project
- Reuse existing auth middleware and notification context — no new auth or notification systems

## Architecture Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Real-time transport | **Socket.IO** | Built-in rooms (station filtering), auto-reconnect, HTTP polling fallback, Azure compatible |
| Station storage | **New `kitchen_stations` table** | Replaces hardcoded strings; enables admin CRUD, per-station TAT targets |
| State source of truth | **Backend (database)** | KDS is stateless — reconnects recover full state from backend |
| Display modes | **URL query params** (`?mode=tv`) | No separate routes; same page adapts via CSS/logic |
| KOT printing | **`react-to-print` + ESC/POS CSS** | Already in project; thermal printer via browser print dialog |
| Audio | **Web Audio API + bundled MP3 files** | Existing notification-context already has `playSound()`; add real audio files |
| Frontend state | **useReducer + Socket.IO events** | No external state library needed; reducer handles order queue mutations |

## Technical Approach

### Database Layer
- New table: `kitchen_stations` (id, outletId, name, emoji, displayOrder, isActive, targetTatMinutes, createdAt, updatedAt)
- New junction table: `product_stations` (productId, stationId) for multi-station products
- Add `stationId` FK to `orderItems` (keep `kitchenStation` varchar temporarily for mobile POS compatibility)
- Add `bumpedAt` timestamp to `orderItems` for TAT calculation
- Migration: seed `kitchen_stations` from existing hardcoded values ('hot', 'cold', 'bar', 'prep'), update FK references

### Backend — Socket.IO Server
- Attach Socket.IO to existing Express HTTP server (no separate port)
- JWT authentication on connection handshake (`socket.handshake.auth.token`)
- Rooms: one per station per outlet (`outlet:{id}:station:{name}`) + one for all orders (`outlet:{id}:all`)
- Events emitted: `kds:new_order`, `kds:item_update`, `kds:order_complete`, `kds:order_cancel`, `kds:station_update`
- POS order creation triggers Socket.IO emit after successful DB insert

### Backend — KDS REST API
- `GET /api/kds/orders` — active orders filtered by station/status, with pagination
- `PATCH /api/kds/orders/:orderId/items/:itemId` — update item kotStatus (pending/preparing/ready), set bumpedAt
- `PATCH /api/kds/orders/:orderId/bump` — bump all items for a station in one transaction
- `POST /api/kds/orders/:orderId/recall` — reset bumped items back to pending (within 15-min window)
- `GET /api/kds/allday` — aggregated item counts for today by station
- `GET /api/kds/metrics` — rolling TAT averages per station
- `CRUD /api/kds/stations` — station management (admin only)

### Frontend — KDS Page Rebuild
- Replace mocked WebSocket context with Socket.IO client connection
- `useKdsReducer` hook: manages order queue state via reducer (ADD_ORDER, UPDATE_ITEM, REMOVE_ORDER, RECALL_ORDER)
- Order cards: reuse existing glassmorphism card design, add keyboard navigation + touch gestures
- Display mode selector: `?mode=standard|tablet|tv&station=<name>&columns=<n>`
- TV mode: fullscreen API, auto-scroll, display-only (no interactive elements)
- Tablet mode: larger touch targets (48px min), persistent station bar
- Elapsed timer: `useInterval` hook updating every second, color thresholds from station's `targetTatMinutes`

### Frontend — Station Admin
- New page under `/admin/stations` or section within `/admin/settings`
- CRUD interface: create/edit/delete stations, drag-to-reorder, toggle active/inactive
- Product assignment: multi-select station picker in the existing product editor modal

### Audio & Notifications
- Bundle 4 MP3 files in `/public/sounds/`: `new-order.mp3`, `rush-order.mp3`, `overdue.mp3`, `order-ready.mp3`
- Extend existing `notification-context.tsx` to use real files instead of Web Audio API beeps
- Browser push notification on order ready (existing `showNotification()` in notification context)

### KOT Printing
- `KotTicket` component: formatted for 80mm thermal printer (monospace, ESC/POS-friendly CSS)
- Auto-print trigger: when new order arrives on station, call `window.print()` on hidden iframe
- Reprint button on KDS order card
- Update `orderItems.kotPrintedAt` on print

## Implementation Strategy

### Phase 1: Foundation (Tasks 1-3)
Database schema + migration, Socket.IO server setup, KDS REST API. This is the backbone — no frontend changes yet.

### Phase 2: Core KDS (Tasks 4-6)
Replace frontend mocks with real Socket.IO connection, rebuild KDS page with bump workflow, add station admin UI.

### Phase 3: Polish (Tasks 7-9)
Display modes (TV/tablet), audio/notifications, KOT printing. These are additive features on a working KDS.

### Testing Strategy
- Backend: API endpoint tests for each KDS route (order fetch, bump, recall, metrics)
- Socket.IO: Connection auth test, event emission test, room filtering test
- Frontend: Manual testing across display modes (desktop, tablet simulator, TV mode)
- Integration: Full POS → KDS flow (create order on POS, verify it appears on KDS within 2s)

## Task Breakdown Preview

- [ ] **Task 1**: Database schema — `kitchen_stations` table, `product_stations` junction, `orderItems.bumpedAt`, migration with seed data
- [ ] **Task 2**: Socket.IO server — attach to Express, JWT auth handshake, room management, event broadcasting
- [ ] **Task 3**: KDS REST API — all 7 endpoints (orders, bump, recall, allday, metrics, station CRUD)
- [ ] **Task 4**: Frontend Socket.IO integration — replace mocked WebSocket context with real Socket.IO client, useKdsReducer hook
- [ ] **Task 5**: KDS page rebuild — order cards with bump workflow, keyboard shortcuts, touch gestures, elapsed timers, urgency colors
- [ ] **Task 6**: Station admin UI — CRUD page for stations, product-station assignment in product editor
- [ ] **Task 7**: Display modes — TV mode (fullscreen, auto-scroll, large text), tablet mode (touch targets, persistent station bar)
- [ ] **Task 8**: Audio, notifications & KOT printing — bundle sound files, extend notification context, KOT ticket component, auto-print
- [ ] **Task 9**: POS integration — emit Socket.IO events on order creation, add "Order Ready" badge to POS order list, waiter notification

**9 tasks total** — 3 backend-only (parallelizable), 3 frontend core (sequential after backend), 3 polish (parallelizable after core).

## Dependencies

### Prerequisites (Already Complete)
- JWT auth with `jsonwebtoken` library (bugfixer Task #1) — needed for Socket.IO auth
- Database indexes on orders/orderItems (bugfixer Task #4) — needed for KDS query performance
- Backend security middleware (bugfixer Task #5) — helmet/compression for Socket.IO server

### New Dependencies
- `socket.io` (server) + `socket.io-client` (frontend) — real-time communication
- 4 royalty-free MP3 audio files — notification sounds

### Internal Dependencies
- POS order creation route (`POST /api/orders/createOrder`) must emit Socket.IO event after DB insert
- Product editor modal must support multi-station selection
- Existing notification context must be extended (not replaced)

## Success Criteria (Technical)

| Criteria | Target | How to Verify |
|----------|--------|---------------|
| Socket.IO connection establishes | < 1 second | Browser DevTools Network tab |
| Order appears on KDS after POS creation | < 2 seconds | Timestamp comparison |
| Bump action round-trip | < 500ms | Network timing |
| KDS page load (standard mode) | < 3 seconds | Lighthouse |
| TV mode renders 12 orders | 60fps, no jank | Chrome Performance profiler |
| Reconnection after disconnect | < 5 seconds | Kill/restore network |
| All KDS API endpoints return correct data | 100% pass | API tests |
| Station CRUD persists and reflects on KDS | Immediate | Manual test |
| KOT prints correctly on 80mm printer | Correct formatting | Physical print test |

## Estimated Effort

| Phase | Tasks | Estimated Effort | Parallelism |
|-------|-------|-----------------|-------------|
| Foundation | 1, 2, 3 | 3-4 days | Tasks 1+2 parallel, then 3 |
| Core KDS | 4, 5, 6 | 4-5 days | Sequential (4→5, 6 parallel with 5) |
| Polish | 7, 8, 9 | 3-4 days | All 3 parallelizable |
| **Total** | **9 tasks** | **10-13 days** | **3 agents can cut to 5-7 days** |

### Critical Path
`Task 1 (schema)` → `Task 3 (API)` → `Task 4 (Socket.IO client)` → `Task 5 (KDS page)` → `Task 9 (POS integration)`

### Parallel Opportunities
- Tasks 1 + 2 (schema + Socket.IO server — different files)
- Tasks 6 + 7 + 8 (station admin + display modes + audio — independent frontend features)

## Tasks Created
- [ ] #8 - Database schema — kitchen_stations, product_stations, orderItems updates (parallel: true)
- [ ] #9 - Socket.IO server — attach to Express, JWT auth, rooms, event broadcasting (parallel: true)
- [ ] #10 - KDS REST API — orders, bump, recall, allday, metrics, station CRUD (parallel: false, depends: #8, #9)
- [ ] #2 - Frontend Socket.IO integration — replace mocked WebSocket, useKdsReducer hook (parallel: false, depends: #9)
- [ ] #3 - KDS page rebuild — bump workflow, keyboard shortcuts, timers, urgency colors (parallel: false, depends: #10, #2)
- [ ] #4 - Station admin UI — CRUD page, product-station assignment (parallel: true, depends: #10)
- [ ] #5 - Display modes — TV mode and tablet mode (parallel: true, depends: #3)
- [ ] #6 - Audio notifications, browser push, and KOT printing (parallel: true, depends: #3)
- [ ] #7 - POS integration — emit Socket.IO events on order creation, order-ready badge (parallel: true, depends: #9, #10)

Total tasks: 9
Parallel tasks: 6 (can be worked on simultaneously)
Sequential tasks: 3 (have dependencies)
Estimated total effort: 72-92 hours (5-7 days with 3 parallel agents)
