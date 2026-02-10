---
name: kds
description: Full rebuild of the Kitchen Display System with real-time WebSocket, configurable stations, bump-bar workflow, and tablet/TV display modes
status: backlog
created: 2026-02-10T08:45:47Z
---

# PRD: Kitchen Display System (KDS) — Full Rebuild

## Executive Summary

Rebuild the Kitchen Display System from the ground up to replace the current mocked/stubbed implementation with a production-grade, real-time kitchen order management system. The new KDS will support configurable kitchen stations, bump-bar workflows, order aging with auto-prioritization, item-level completion tracking, recall functionality, all-day counts, sound alerts, and optimized display modes for wall-mounted TVs and kitchen tablets.

The existing KDS page has the right UI scaffolding but is operationally non-functional — `getKdsOrders()` returns an empty array, `updateKdsOrderStatus()` is a no-op, and the WebSocket connection is fully mocked with simulated data. This rebuild delivers the complete backend integration, real-time communication layer, and production-ready frontend.

## Problem Statement

### Current State
- **KDS page exists** but is non-functional in production — backend API endpoints are stubbed
- **WebSocket is mocked** — generates fake orders every 15 seconds instead of real-time data
- **No order status persistence** — bumping/completing items doesn't save to the database
- **Stations are hardcoded** — Hot Kitchen, Cold Kitchen, Bar, Prep are fixed in the frontend UI
- **No KOT printing** — schema has `kotPrintedAt` field but no implementation
- **No TV/tablet optimization** — single responsive layout not suited for kitchen environments

### Why Now
- The POS system is functional and creating real orders
- Kitchen staff have no way to receive and manage incoming orders digitally
- Manual paper ticket systems create delays, errors, and lost orders
- Restaurant efficiency metrics (TAT) cannot be tracked without digital kitchen workflow
- The existing UI foundation and schema fields make this a high-leverage rebuild

### Business Impact
- **Order accuracy**: Eliminate handwriting misreads and lost tickets
- **Speed**: Reduce average order completion time by 20-30%
- **Visibility**: Real-time tracking of every order through preparation
- **Accountability**: Know which station is behind, which items are delayed
- **Customer satisfaction**: Faster, more accurate food delivery

## User Stories

### Kitchen Staff (Line Cook / Chef)

**US-1: View station orders in real-time**
> As a line cook at the hot kitchen station, I want to see only the orders assigned to my station, appearing instantly when placed, so I can start preparing without delay.

Acceptance Criteria:
- Orders appear on my station within 2 seconds of being placed
- Only items assigned to my station are visible
- New orders trigger an audio alert and visual flash
- Orders are sorted by age (oldest first)

**US-2: Bump completed items**
> As a cook, I want to mark individual items as done by tapping/clicking them, so the system tracks my progress and notifies when the full order is ready.

Acceptance Criteria:
- Tap/click an item to cycle: pending → preparing → ready
- "Bump All" button marks all items on my station as ready
- When all items across all stations are ready, the order auto-completes
- Bumped items show strikethrough with completion time

**US-3: Recall a bumped order**
> As a cook, I want to recall a recently bumped order if I made a mistake, so I can correct the status.

Acceptance Criteria:
- "Recall" button shows last 10 bumped orders
- Recalled orders return to the active queue at their original position
- Recall window is 15 minutes (configurable)

**US-4: See order urgency at a glance**
> As a cook, I want orders to visually indicate how long they've been waiting, so I can prioritize the oldest ones.

Acceptance Criteria:
- Green border: < 5 minutes
- Yellow border: 5-10 minutes
- Red border: > 10 minutes (flashing)
- Rush orders always show red with "RUSH" badge
- Elapsed time displays as MM:SS, updating live

### Kitchen Manager

**US-5: Configure stations dynamically**
> As a kitchen manager, I want to create, rename, reorder, and deactivate kitchen stations, so the KDS matches my kitchen layout.

Acceptance Criteria:
- Admin UI to manage stations (name, icon/emoji, display order, active/inactive)
- Assign products to stations (product → station mapping)
- Default station for new products (configurable)
- Changes reflect immediately on all active KDS displays
- At least one station must remain active

**US-6: View all-day counts**
> As a kitchen manager, I want to see how many of each item have been ordered today (all-day count), so I can manage prep and stock.

Acceptance Criteria:
- Toggle "All-Day" view showing item name + total quantity ordered today
- Updates in real-time as new orders come in
- Grouped by station
- Filterable by time range (lunch, dinner, custom)

**US-7: Monitor TAT metrics live**
> As a kitchen manager, I want to see average turnaround time per station and per item, so I can identify bottlenecks.

Acceptance Criteria:
- Live average TAT per station (last 1 hour rolling)
- Highlight stations exceeding target TAT (configurable threshold)
- Item-level TAT for top 10 slowest items
- Visible on manager dashboard overlay

### Waitstaff / Front-of-House

**US-8: Get notified when order is ready**
> As a waiter, I want to be notified on my device when an order for my table is ready for pickup, so I can serve quickly.

Acceptance Criteria:
- Push notification to waiter's device/browser when all items are ready
- Notification shows table number and order number
- Sound alert plays on waiter's device
- "Order Ready" status visible on POS order list

### Restaurant Owner

**US-9: Display KDS on wall-mounted TV**
> As an owner, I want to display the KDS on a wall-mounted TV in the kitchen, so all cooks can see the order queue without individual devices.

Acceptance Criteria:
- TV mode: large text, high contrast, auto-scroll
- No interactive elements (display-only)
- Configurable number of orders visible (4, 6, 8, 12)
- Auto-advances when orders are bumped from a tablet
- Full-screen mode with no browser chrome
- Works on any smart TV browser or Chromecast

**US-10: Print KOT tickets**
> As an owner, I want Kitchen Order Tickets printed automatically when orders are placed, as a backup to the digital display.

Acceptance Criteria:
- Auto-print KOT to station-specific thermal printer
- KOT includes: order number, table, items, modifiers, notes, timestamp
- Duplicate KOT for split-station orders
- Print on demand (reprint button)
- Update `kotPrintedAt` timestamp in database

## Requirements

### Functional Requirements

#### FR-1: Real-Time Order Pipeline
- Replace mocked WebSocket with real-time connection (WebSocket or SSE)
- Backend broadcasts order events: `NEW_ORDER`, `ITEM_STATUS_CHANGE`, `ORDER_COMPLETE`, `ORDER_CANCELLED`
- Frontend subscribes per station — receives only relevant events
- Automatic reconnection with exponential backoff (1s, 2s, 4s, 8s, max 30s)
- Offline fallback: REST polling every 10 seconds when WebSocket disconnects
- Order queue state persisted on backend — KDS recovers full state on reconnect

#### FR-2: Backend KDS API
- `GET /api/kds/orders?station=<name>&status=pending,preparing` — fetch active orders for station
- `PATCH /api/kds/orders/:orderId/items/:itemId` — update item status (pending/preparing/ready)
- `PATCH /api/kds/orders/:orderId/bump` — bump entire order for a station
- `POST /api/kds/orders/:orderId/recall` — recall a bumped order
- `GET /api/kds/allday?station=<name>&date=<date>` — all-day counts
- `GET /api/kds/metrics?station=<name>&window=60` — TAT metrics
- All endpoints require authentication (captain+ role)

#### FR-3: Configurable Station Management
- New database table: `kitchen_stations` (id, outletId, name, emoji, displayOrder, isActive, targetTatMinutes, createdAt, updatedAt)
- Admin CRUD UI for stations (under Settings or dedicated admin page)
- Product → station assignment in product editor (replace hardcoded `kitchenStation` varchar with FK to `kitchen_stations`)
- Migration path: map existing `'hot'`, `'cold'`, `'bar'`, `'prep'` values to new station records
- Multi-station products: a product can be assigned to multiple stations (e.g., a combo meal)

#### FR-4: Bump-Bar Workflow
- Item-level status progression: `pending` → `preparing` → `ready`
- Station-level bump: marks all items for that station as `ready`
- Order auto-completes when all items across all stations reach `ready`
- Keyboard shortcuts for bump operations:
  - `Space` — bump selected item
  - `Enter` — bump all items on current order
  - `Tab` — next order
  - `Shift+Tab` — previous order
  - `R` — recall last bumped
  - `F` — toggle fullscreen
- Touch gestures: swipe right to bump item, swipe left to recall

#### FR-5: Order Aging & Prioritization
- Live elapsed timer on each order card (MM:SS)
- Color-coded urgency thresholds (configurable per station):
  - Green: under target TAT
  - Yellow: 75-100% of target TAT
  - Red: over target TAT (pulsing animation)
- Rush orders (flagged at POS) always show at top with red badge
- Auto-sort: oldest orders first, rush orders override

#### FR-6: All-Day Counts
- Aggregate count of each product ordered today
- Real-time updates as orders are placed
- Grouped by station, sortable by count
- Time window filter (all day, lunch, dinner, custom range)
- Accessible via toggle overlay on main KDS view

#### FR-7: Display Modes
- **Standard Mode**: Interactive grid, touch/mouse/keyboard
  - Responsive columns: 2 (mobile), 3 (tablet), 4 (desktop)
- **Tablet Mode**: Larger touch targets (min 44px), simplified UI
  - Optimized for 10" tablets (iPad, Samsung Tab)
  - Persistent station selector at top
  - Pull-to-refresh gesture
- **TV Mode**: Display-only, no interaction
  - Extra-large typography (24px+ base)
  - High contrast (pure black background, bright text)
  - Auto-scroll through orders
  - Configurable grid: 2x2, 2x3, 3x4
  - No browser chrome (fullscreen API)
  - URL parameter: `?mode=tv&station=hot&columns=3`

#### FR-8: Audio & Notification System
- Distinct sounds for: new order, rush order, order overdue, order ready
- Provide actual audio files (not just Web Audio API fallback)
- Volume control in KDS settings
- Browser push notifications for waitstaff (order ready)
- Sound mute toggle (persistent per device)

#### FR-9: KOT Printing
- Auto-print KOT to thermal printer when order is placed
- Route to station-specific printer (one printer per station)
- KOT format: order number, table, timestamp, items (name, qty, modifiers, notes)
- Reprint button on KDS order card
- Track `kotPrintedAt` per order item in database
- Support ESC/POS protocol for thermal printers (80mm width)

#### FR-10: Order Ready Notification to POS/Waiter
- When all items in an order are bumped as ready:
  - Update order status to `ready` in database
  - Send real-time notification to POS (order list shows "Ready" badge)
  - Send browser push notification to assigned waiter
  - Optional: trigger WhatsApp notification to customer (existing integration)

### Non-Functional Requirements

#### NFR-1: Performance
- Order appears on KDS within **2 seconds** of POS submission
- UI renders 50+ active orders without jank (60fps)
- Item bump action completes in **< 500ms** (including backend round-trip)
- WebSocket reconnection within **5 seconds** of disconnect
- KDS page initial load under **3 seconds** on 4G connection

#### NFR-2: Reliability
- KDS must work during brief network outages (queue actions, sync on reconnect)
- No lost orders — backend is source of truth, KDS recovers state on reconnect
- Graceful degradation: if WebSocket fails, auto-fallback to REST polling
- Zero data loss on page refresh (state restored from backend)

#### NFR-3: Scalability
- Support 10+ simultaneous KDS displays per outlet
- Handle 200+ orders per hour without degradation
- WebSocket server handles 50+ concurrent connections per outlet

#### NFR-4: Security
- KDS endpoints require authentication (captain+ role minimum)
- Station-specific access control (cook only sees assigned station)
- No sensitive customer data on KDS display (no phone numbers, no payment details)
- WebSocket connections authenticated via JWT

#### NFR-5: Accessibility
- High contrast mode for kitchen environment (grease, steam, distance viewing)
- Minimum 16px font on standard mode, 24px on TV mode
- Touch targets minimum 44x44px
- Screen reader compatible status updates
- Keyboard-only navigation support

## Success Criteria

| Metric | Target | Measurement |
|--------|--------|-------------|
| Order-to-KDS latency | < 2 seconds | Backend timestamp vs. KDS display timestamp |
| Average TAT reduction | 20% improvement | Compare pre/post average order completion time |
| Order accuracy | 99%+ | Orders completed without recall/void |
| KDS uptime | 99.9% | WebSocket connection availability |
| Kitchen staff adoption | 100% within 1 week | All stations using KDS vs. paper |
| Bump action speed | < 500ms | Action to confirmation round-trip |
| Page load time | < 3 seconds | Lighthouse measurement |

## Constraints & Assumptions

### Constraints
- Must work within existing Express.js backend (no new server framework)
- Must use existing Drizzle ORM + PostgreSQL database
- WebSocket implementation must be compatible with Azure deployment
- Must coexist with the mobile POS Flutter app (shared backend)
- KOT printing limited to browsers that support Web Print API or connected thermal printers
- Budget for real-time: prefer WebSocket over paid services (no Pusher/Ably)

### Assumptions
- Kitchen has reliable WiFi (can tolerate 30s outages, not 30min)
- At least one tablet or PC per kitchen station
- TV displays are smart TVs or connected to a Chromecast/PC with a browser
- Products already have `kitchenStation` field populated (migration from varchar to FK)
- Audio playback is permitted in kitchen environment (not muted by browser policy)
- Thermal printers are ESC/POS compatible and network-accessible

## Out of Scope

- **Customer-facing order tracking** (e.g., "Your order is being prepared" screen) — separate PRD
- **Inventory auto-deduction from KDS** — already handled at order creation time in POS
- **Recipe display on KDS** — cooks know recipes; KDS shows what to make, not how
- **Multi-outlet KDS aggregation** — each outlet has independent KDS; no cross-outlet view
- **Mobile app KDS** — Flutter app remains POS-only; KDS is web-based
- **AI-powered order routing** — stations are manually configured, not auto-assigned
- **Historical KDS analytics dashboard** — TAT data stored but dedicated analytics page is separate

## Dependencies

### Internal
- **POS System**: Must emit order events when orders are created/modified (currently works via direct DB insert)
- **Backend Express Server**: KDS routes added alongside existing routes
- **Database Schema**: New `kitchen_stations` table, migration of existing `kitchenStation` varchar
- **Auth System**: JWT authentication for WebSocket connections (Task #1 from bugfixer sprint — now complete)

### External
- **WebSocket Library**: `ws` (Node.js) or `socket.io` for server-side; native WebSocket on client
- **Thermal Printer**: ESC/POS compatible printers for KOT (optional — KDS works without printing)
- **Audio Files**: 4 notification sounds (new order, rush, overdue, ready) — can use royalty-free sources
- **TV/Tablet Hardware**: Kitchen procures devices; KDS is browser-based, no native app needed

### Completed Prerequisites (from bugfixer sprint)
- JWT authentication replaced with `jsonwebtoken` library (secure WebSocket auth)
- Database SSL enabled (secure real-time connections)
- Backend security middleware added (helmet, compression, request logging)
- N+1 queries fixed (order fetching performance)
- Database indexes added (order query speed)

## Technical Notes

### Existing Schema Fields to Leverage
- `orderItems.kitchenStation` — already stores station assignment per item
- `orderItems.kotStatus` — already has `'pending'` default, ready for status tracking
- `orderItems.kotPrintedAt` — timestamp field for KOT print tracking
- `products.kitchenStation` — source of truth for product → station mapping

### Migration Strategy
1. Create `kitchen_stations` table with seed data from existing hardcoded values
2. Add `kitchenStationId` FK to `products` and `orderItems`
3. Migrate existing varchar values to FK references
4. Keep varchar field temporarily for backward compatibility with mobile POS
5. Remove varchar field after mobile POS is updated

### Real-Time Architecture Options
- **Option A**: Native WebSocket (`ws` library) — lightweight, full control
- **Option B**: Socket.IO — auto-reconnection, rooms, fallback to polling
- **Option C**: Server-Sent Events (SSE) — simpler, one-directional, HTTP-based

Recommendation: **Socket.IO** for built-in rooms (station filtering), auto-reconnection, and Azure compatibility.
