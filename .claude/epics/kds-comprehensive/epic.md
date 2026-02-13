---
name: kds-comprehensive
status: backlog
created: 2026-02-13T19:20:13Z
progress: 0%
prd: .claude/prds/kds.md
github: [Will be updated when synced to GitHub]
---

# Epic: KDS Comprehensive Improvement Plan

## 1. Current State Audit

### What Exists (Working)
| Component | File | Status |
|-----------|------|--------|
| KDS display page with PIN login | `apps/web_dashboard/app/kds-display/page.tsx` (492 lines) | Working — monolithic single file |
| Order cards with urgency colors | Inline in page.tsx (`KdsCard` component) | Working — green/yellow/red borders |
| Item status cycling (pending→preparing→ready) | page.tsx `cycleItemStatus` | Working — optimistic UI + API call |
| Station tab filtering | page.tsx `selectedStation` state | Working — "All" + per-station tabs |
| Bump All button per order | page.tsx `bumpOrder` | Working — bumps all items then removes card |
| Fullscreen toggle | page.tsx `toggleFullscreen` | Working |
| Live clock | page.tsx `clock` state | Working |
| Elapsed timer per order (MM:SS) | page.tsx `KdsCard` effect | Working — 1s interval with urgency calc |
| Backend KDS REST API | `backend/src/routes/kds.ts` (28KB) | Working — 10+ endpoints with Zod validation |
| Station CRUD API | kds.ts POST/GET/PATCH/DELETE /api/kds/stations | Working |
| Product-station assignment API | kds.ts POST/DELETE /api/kds/stations/:id/products | Working |
| Database schema (kitchenStations, productStations, orderItems KDS fields) | `backend/src/database/schema.ts` | Working — full schema with indexes |
| Supabase Realtime subscription | `app/lib/kds-socket-context.tsx` | Working — listens to order_items + orders table changes |
| Polling fallback (5s fast / 10s slow) | kds-socket-context.tsx | Working |
| useKdsReducer state management | `app/lib/useKdsReducer.ts` | Working — SET_ORDERS, ADD_ORDER, UPDATE_ITEM, REMOVE_ORDER, RECALL_ORDER |
| KDS types (KdsOrder, KdsOrderItem, KDS_EVENTS) | `app/lib/kds-types.ts` | Working |
| Audio system (Web Audio API synth tones) | `app/lib/kds-audio.ts` | Working — 4 sounds, volume/mute in localStorage |
| Error boundary component | `app/components/kds/KdsErrorBoundary.tsx` | Working |
| TV layout component | `app/components/kds/KdsTvLayout.tsx` | Exists but NOT wired into page.tsx |
| Tablet layout component | `app/components/kds/KdsTabletLayout.tsx` | Exists but NOT wired into page.tsx |
| KOT ticket component | `app/components/kds/KotTicket.tsx` | Exists but NOT wired into page.tsx |
| Print manager component | `app/components/kds/KdsPrintManager.tsx` | Exists but NOT wired into page.tsx |
| Recall panel component | `app/components/kds/KdsRecallPanel.tsx` | Exists but NOT wired into page.tsx |
| Mode selector component | `app/components/kds/KdsModeSelector.tsx` | Exists but NOT wired into page.tsx |
| Header component | `app/components/kds/KdsHeader.tsx` | Exists but NOT wired — page has its own inline header |
| Station bar component | `app/components/kds/KdsStationBar.tsx` | Exists but NOT wired — page has its own inline station tabs |
| Order card component | `app/components/kds/KdsOrderCard.tsx` | Exists but NOT wired — page has its own inline `KdsCard` |
| Item row component | `app/components/kds/KdsItemRow.tsx` | Exists but NOT wired |
| Seed script | `backend/src/scripts/seedKitchenStations.ts` | Working |
| Socket.IO server setup | `backend/src/services/socketio.ts` | Working — JWT auth, rooms, emitKdsEvent |
| Mobile KDS (Flutter) | `apps/mobile_pos/lib/features/kds/` (4 files) | Exists — basic polling KDS |

### What's Missing
| Feature | Priority | Notes |
|---------|----------|-------|
| Display modes (TV/Tablet) not connected | P0 | Components exist, page.tsx ignores them |
| Recall panel not connected | P0 | Component exists, no UI trigger in page |
| KOT printing not connected | P1 | Component exists, no auto-print or manual trigger |
| Audio alerts not triggered | P1 | kds-audio.ts exists, page.tsx never calls playKdsSound() |
| Keyboard shortcuts (Space/Enter/Tab/R/F) | P1 | None implemented in page.tsx |
| Touch gestures (swipe to bump) | P2 | Not implemented |
| All-day counts view | P2 | Backend endpoint exists, no frontend UI |
| TAT metrics overlay | P2 | Backend endpoint exists, no frontend UI |
| Station admin UI | P1 | Backend API exists, no frontend admin page |
| Browser push notifications (order ready) | P2 | Not implemented |
| Offline queue (actions during disconnect) | P2 | Not implemented — actions just fail silently |
| Error boundary not wrapping order cards | P1 | Component exists, page.tsx doesn't use it |

### Performance Bottlenecks
1. **Full re-fetch on every change** — Supabase Realtime triggers `fetchOrders()` which re-fetches ALL orders, not incremental updates
2. **No virtualization** — renders all orders in DOM regardless of count (100+ orders will jank)
3. **1-second timer intervals per card** — each `KdsCard` runs its own `setInterval`, N orders = N intervals
4. **Bump All sends N individual API calls** — `Promise.all(pending.map(...))` instead of single batch endpoint
5. **Polling always active** — even when Realtime is working, 10s poll still fires

### Code Smells
1. **Monolithic page.tsx** (492 lines) — PIN login, order card, main display all in one file despite 10 extracted components sitting unused
2. **Duplicate components** — `KdsCard` inline vs `KdsOrderCard.tsx`, inline header vs `KdsHeader.tsx`, inline station tabs vs `KdsStationBar.tsx`
3. **KdsSocketProvider not used** — page.tsx manages its own polling instead of using the context provider
4. **Hardcoded outletId** in PIN login (`'11111111-1111-1111-1111-111111111111'`)
5. **No error handling on bump** — catch blocks just silently call `fetchOrders()`

---

## 2. Core Features

### 2.1 Real-Time Order Queue
| Aspect | Current State | Recommended Change | Priority | Approach | Complexity |
|--------|--------------|-------------------|----------|----------|------------|
| Transport | Supabase Realtime + REST polling | **Keep as-is** — Supabase Realtime works and is simpler than Socket.IO for the frontend. Socket.IO server exists but frontend uses Supabase directly. This is fine. | — | No change needed | — |
| Incremental updates | Full re-fetch on every event | **Use Supabase Realtime payload** for incremental dispatch (ADD_ORDER, UPDATE_ITEM) instead of re-fetching everything | P1 | Parse Realtime payload → dispatch action directly; keep periodic full-fetch as consistency check every 30s | M |
| Reconnection | Supabase handles reconnect; polling as fallback | **Good enough** — already has dual mechanism | — | No change | — |

### 2.2 Order Lifecycle (New → In Progress → Ready → Served → Completed)
| Aspect | Current State | Recommended Change | Priority | Approach | Complexity |
|--------|--------------|-------------------|----------|----------|------------|
| Item-level states | pending → preparing → ready (3 states) | **Keep as-is** — 3 states covers the workflow | — | No change | — |
| Order-level completion | Auto-removes from UI when all items ready | **Add "Served" state** — order stays visible as "Ready" until waiter confirms pickup, then removed | P1 | Add `served` status to order; "Ready" orders show green but stay visible; waiter bumps to "Served" from POS | M |
| Order cancellation | Not visible on KDS | **Show cancelled orders briefly** with strikethrough + red "CANCELLED" badge, auto-remove after 5s | P1 | Listen for order cancel event; show flash card; auto-remove with timeout | S |

### 2.3 Multi-Station Routing
| Aspect | Current State | Recommended Change | Priority | Approach | Complexity |
|--------|--------------|-------------------|----------|----------|------------|
| Station assignment | Products mapped to stations via productStations junction table | **Working correctly** | — | No change | — |
| Station filtering | Tab bar filters orders by station name | **Working correctly** | — | No change | — |
| Multi-station products | Schema supports it (junction table) | **Already supported** — a combo meal routes items to multiple stations | — | No change | — |
| Expo station | Not implemented | **Add "Expo" concept** — a view that shows orders where ALL station items are ready, for final plating/pickup | P2 | Filter: show orders where every item across all stations is `ready` | S |

### 2.4 Order Bumping
| Aspect | Current State | Recommended Change | Priority | Approach | Complexity |
|--------|--------------|-------------------|----------|----------|------------|
| Item bump | Tap to cycle pending→preparing→ready | **Working** | — | No change | — |
| Station bump | "Bump All" button marks all items ready | **Use batch endpoint** instead of N individual calls | P1 | Change `bumpOrder` to call `PATCH /api/kds/orders/:id/bump` (already exists) instead of Promise.all | S |
| Sound on bump | Silent | **Play "order_ready" sound** when last item bumped | P1 | Call `playKdsSound('order_ready')` after successful bump-all | S |

### 2.5 Per-Order Timers with Color-Coded Urgency
| Aspect | Current State | Recommended Change | Priority | Approach | Complexity |
|--------|--------------|-------------------|----------|----------|------------|
| Elapsed timer | Each card has its own setInterval (1s) | **Single shared timer** — one interval updates all cards | P1 | Single `requestAnimationFrame` or `setInterval` at page level; pass `now` timestamp down; cards compute elapsed from props | S |
| Urgency colors | Green (<50% TAT), Yellow (50-100%), Red (>100%) | **Working correctly** | — | No change | — |
| Red pulsing | Red border only, no animation | **Add pulse animation** on red orders | P1 | Add `animate-pulse` class when urgency === 'red' | S |

### 2.6 Sound/Visual Alerts
| Aspect | Current State | Recommended Change | Priority | Approach | Complexity |
|--------|--------------|-------------------|----------|----------|------------|
| Audio system | kds-audio.ts exists with 4 synth sounds | **Wire it into page** — play sounds on new order, rush order, overdue | P0 | Import `playKdsSound`; call on new order arrival and when order crosses red threshold | S |
| Visual flash | None | **Flash new order card** — brief white border animation on arrival | P1 | CSS animation class on new orders for 2s | S |

### 2.7 Void/Cancel/86'd Handling
| Aspect | Current State | Recommended Change | Priority | Approach | Complexity |
|--------|--------------|-------------------|----------|----------|------------|
| Order cancellation | Not shown on KDS | **Show cancelled flash** — red overlay for 5s then auto-remove | P1 | Listen for cancel events; add CANCEL_ORDER action to reducer | S |
| Item void | Not supported | **Support voiding individual items** — show strikethrough with "VOID" badge | P2 | Add `voided` status; backend already has `cancelled` on orders | M |
| 86'd (out of stock) | Not shown | **Show 86'd items** with warning on KDS when product is marked out-of-stock | P2 | Listen for product stock events; overlay on affected pending items | M |

### 2.8 Order Grouping by Table
| Aspect | Current State | Recommended Change | Priority | Approach | Complexity |
|--------|--------------|-------------------|----------|----------|------------|
| Table display | Shows table number badge (T{n}) | **Working** | — | No change | — |
| Group by table | Not implemented | **Add "Group by Table" toggle** — combines orders from same table into one card | P2 | Group orders by tableNumber; render combined card with sub-order sections | M |

### 2.9 Priority Flagging
| Aspect | Current State | Recommended Change | Priority | Approach | Complexity |
|--------|--------------|-------------------|----------|----------|------------|
| Rush orders | Sorted first, red border, "RUSH" badge with pulse | **Working correctly** | — | No change | — |
| Manual priority change | Not supported on KDS | **Add priority toggle** — long-press/right-click to mark as rush from KDS | P2 | Add context menu or long-press handler; call backend to update priority | S |

---

## 3. Enterprise Features

### 3.1 Multi-Location Dashboard
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Single outlet only | **Defer** — PRD explicitly marks this out of scope | P2 | Future: aggregate KDS metrics across outlets in a manager dashboard | XL |

### 3.2 Role-Based Station Assignment
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Any authenticated user sees all stations | **Add station permission mapping** — assign staff to specific stations, auto-filter on login | P2 | New `staff_stations` junction table; PIN login auto-selects assigned station; hide "All Stations" for non-managers | M |

### 3.3 KDS Analytics
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Backend has `GET /api/kds/metrics` endpoint | **Build metrics overlay UI** — avg ticket time, bottleneck station, peak hour chart | P2 | Overlay panel triggered by button; fetch from existing metrics endpoint; render with simple bar charts (no charting lib needed — CSS bars) | M |

### 3.4 Offline Mode with Auto-Sync
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Actions fail silently on disconnect | **Queue bump actions offline** — store in localStorage, replay on reconnect | P1 | Create action queue in localStorage; on reconnect, replay queued bumps; show "offline" badge and queued count | M |

### 3.5 Configurable SLA Thresholds
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Per-station `targetTatMinutes` exists in DB (default 10) | **Already implemented in schema** — just needs admin UI to configure it | P1 | Station admin page (see 6.2) already has field; just need to expose it | S |

### 3.6 Kitchen Capacity Throttling
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Not implemented | **Defer** — low immediate value | P2 | Future: set max concurrent orders per station; hold new orders in queue; release when capacity frees | L |

### 3.7 Shift Handoff Summary
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Not implemented | **Defer** | P2 | Future: snapshot of pending orders, avg TAT, items completed at shift end | M |

### 3.8 Multi-Language Support
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| English only | **Defer** — PRD marks out of scope | P2 | Future: i18n with next-intl | L |

### 3.9 Historical Order Replay
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Not implemented | **Defer** | P2 | Future: replay past orders with timestamps for training | L |

---

## 4. Unique Differentiators

### 4.1 AI Prep Time Prediction
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Static TAT targets per station | **Defer** — requires significant historical data first | P2 | Future: collect TAT data for 3+ months; train simple regression model; predict per-item prep time based on current queue depth, time of day, item complexity | XL |

### 4.2 Smart Order Sequencing (Same-Table Items Finish Together)
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Not implemented | **Add table-aware urgency** — when one station finishes table items, boost priority of same-table items on other stations | P2 | When order items from table X are bumped on station A, emit event; station B sees visual indicator "Table X waiting" on those items | M |

### 4.3 Ingredient-Level Low-Stock Alerts
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Not on KDS | **Show "LOW STOCK" badge** on items whose ingredients are below threshold | P2 | Query stock levels on order load; badge items with low-stock ingredients; poll stock every 60s | M |

### 4.4 Voice Callout (TTS)
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Not implemented | **Add optional TTS** — announce new orders and ready orders via browser SpeechSynthesis API | P2 | Use `window.speechSynthesis.speak()` — "New order, table 5, 3 items"; configurable on/off in settings | S |

### 4.5 Dynamic Station Load Balancing
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Not implemented | **Defer** — requires AI/ML | P2 | Future: auto-reassign items between equivalent stations based on queue depth | XL |

### 4.6 Customer Wait-Time Estimation to FOH
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Not implemented | **Show estimated wait on POS** — simple calculation: (queue position × avg TAT) | P2 | Backend calculates: `position_in_queue × rolling_avg_tat_minutes`; push to POS order detail | M |

### 4.7 Visual Recipe/Plating Reference
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Not implemented | **Defer** — PRD marks out of scope ("cooks know recipes") | P2 | Future: product image thumbnail on KDS card | S |

### 4.8 Dependency-Aware Firing
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Not implemented | **Defer** — complex course-based system | P2 | Future: courses define firing order; KDS holds course 2 items until course 1 is ready | XL |

### 4.9 Two-Way Kitchen↔Server Messaging
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Not implemented | **Add simple message buttons** — "Need Runner", "86'd Item", "Delay" | P2 | Predefined messages sent via Supabase Realtime to POS; no free-text needed | M |

---

## 5. UI/UX Improvements

### 5.1 Wire Up Existing Components (THE BIGGEST WIN)
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| 10 extracted components sitting unused; monolithic page.tsx duplicates their functionality | **Refactor page.tsx to use existing components** — KdsHeader, KdsStationBar, KdsOrderCard, KdsItemRow, KdsModeSelector, KdsRecallPanel, KdsPrintManager, KdsTvLayout, KdsTabletLayout, KdsErrorBoundary | P0 | Replace inline implementations with component imports; wire mode selector to switch layouts; wrap cards in error boundary | L |

### 5.2 Touch Optimization
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Min touch targets 48px on items | **Already decent** — buttons are `min-h-[48px]` | — | No change needed on targets | — |
| No swipe gestures | **Add swipe-to-bump** — swipe right on item to advance status | P1 | Use `touch-action` CSS + pointer events; detect horizontal swipe > 50px; call cycleItemStatus | M |

### 5.3 High Contrast / Dark Theme
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Dark theme only (slate-950 bg) | **Good for kitchen** — dark is correct for bright kitchen environments | — | No change needed | — |
| Contrast | Text is sometimes slate-400 on slate-900 | **Increase contrast** on secondary text to slate-300 minimum | P1 | Update tailwind classes on secondary text elements | S |

### 5.4 Customizable Card Layout
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Fixed 1/2/3/4 column responsive grid | **Add column override** via URL param `?columns=N` | P1 | KdsModeSelector already parses `columns` param; wire it to grid class | S |

### 5.5 Drag-and-Drop Reprioritization
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Not implemented | **Defer** — low value in kitchen (greasy hands can't drag) | P2 | Future: drag-and-drop with dnd-kit | L |

### 5.6 Fullscreen Kiosk Mode
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Fullscreen toggle exists (F key and button) | **Add auto-fullscreen on TV mode** — URL param `?mode=tv` auto-enters fullscreen | P1 | Check URL params on mount; if mode=tv, auto-request fullscreen | S |

### 5.7 Accessibility
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| No ARIA labels | **Add aria-labels** to order cards, status badges, buttons | P1 | Add `aria-label`, `role`, `aria-live` for order updates | S |
| No keyboard navigation | **Add keyboard shortcuts** — Space (bump), Enter (bump all), Tab (next order), R (recall), F (fullscreen) | P0 | Add `keydown` listener at page level; track selected order index; dispatch actions | M |

---

## 6. Refactoring

### 6.1 Component Decomposition (P0 — Critical)
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| page.tsx = 492 lines containing KdsPinLogin + KdsCard + KdsDisplayContent + KdsDisplayPage all inline | **Split into existing components** — the components already exist! Just wire them | P0 | page.tsx should be ~50 lines: import KdsHeader, KdsStationBar, KdsOrderCard, KdsModeSelector, etc.; use KdsSocketProvider context instead of inline polling; delete duplicate inline code | M |

### 6.2 State Management (P1)
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| page.tsx has its own useState for orders + inline polling; KdsSocketProvider exists but is unused | **Use KdsSocketProvider** — wrap page in provider, use `useKdsSocket()` hook in components | P1 | Remove inline polling from page.tsx; wrap in `<KdsSocketProvider>`; all child components use `useKdsSocket()` for state | M |

### 6.3 Virtualized Lists (P2)
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Renders all orders in flat grid | **Add virtual scrolling** for 100+ orders | P2 | Use `react-virtual` or CSS `content-visibility: auto` for large order counts; only matters for very busy kitchens | M |

### 6.4 Error Handling / Retry (P1)
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| catch blocks silently re-fetch | **Show toast on error** + exponential retry for bump actions | P1 | Add toast notification on bump failure; retry 3x with backoff; revert optimistic update on permanent failure | S |

### 6.5 Test Coverage (P2)
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Zero frontend tests for KDS | **Add critical path tests** — reducer tests, API call tests | P2 | Jest tests for useKdsReducer (all 6 action types); mock API tests for bump/recall flows | M |

### 6.6 Hardcoded Values (P1)
| Current State | Recommended Change | Priority | Approach | Complexity |
|--------------|-------------------|----------|----------|------------|
| Outlet ID hardcoded as `'11111111-...'` in PIN login | **Read from environment or session** | P1 | Get outletId from login response; store in localStorage alongside user | S |

---

## Task Breakdown (10 Tasks, Priority Order)

### P0 — Must Do First

- [ ] **Task 1: Wire existing components into page.tsx** — Replace 492-line monolith with imports of KdsHeader, KdsStationBar, KdsOrderCard, KdsItemRow, KdsModeSelector, KdsRecallPanel, KdsErrorBoundary. Use KdsSocketProvider instead of inline polling. Delete duplicate inline code. This single task unlocks TV mode, tablet mode, recall panel, error boundaries, and mode selection.
  - *Files*: `app/kds-display/page.tsx`, all `app/components/kds/*.tsx`
  - *Complexity*: **L** (large refactor but low risk — components already exist and work)

- [ ] **Task 2: Add keyboard shortcuts + audio alerts** — Implement Space/Enter/Tab/Shift+Tab/R/F keyboard shortcuts. Wire `playKdsSound()` calls on new order, rush order, and overdue threshold crossing. Add red-urgency pulse animation.
  - *Files*: `app/kds-display/page.tsx`, `app/lib/kds-audio.ts`
  - *Complexity*: **M**

### P1 — Do Next

- [ ] **Task 3: Batch bump + offline action queue** — Replace N individual API calls in bumpOrder with single `PATCH /api/kds/orders/:id/bump` endpoint (already exists). Add localStorage action queue for bumps during disconnect; replay on reconnect. Show toast on errors instead of silent re-fetch.
  - *Files*: `app/kds-display/page.tsx`, new `app/lib/kds-offline-queue.ts`
  - *Complexity*: **M**

- [ ] **Task 4: Incremental Realtime updates** — Parse Supabase Realtime event payload and dispatch targeted actions (ADD_ORDER for inserts, UPDATE_ITEM for updates, REMOVE_ORDER for deletes) instead of full re-fetch. Keep 30s full-sync as consistency check.
  - *Files*: `app/lib/kds-socket-context.tsx`
  - *Complexity*: **M**

- [ ] **Task 5: Order cancellation display + served state** — Show cancelled orders as flash card (red, 5s auto-remove). Add "served" state so Ready orders stay visible until waiter confirms pickup from POS. Add cancel/served event handling in reducer.
  - *Files*: `app/lib/useKdsReducer.ts`, `app/lib/kds-types.ts`, `backend/src/routes/kds.ts`
  - *Complexity*: **M**

- [ ] **Task 6: Station admin UI** — Build admin page or settings section for station CRUD (create, edit, delete, reorder, toggle active). Backend API already exists. Include targetTatMinutes configuration per station.
  - *Files*: New `app/admin/stations/page.tsx` or section in existing settings
  - *Complexity*: **M**

- [ ] **Task 7: Shared timer + contrast + accessibility fixes** — Replace per-card setInterval with single page-level timer. Fix contrast (slate-400 → slate-300 minimum). Add ARIA labels to cards, buttons, status badges. Add `aria-live` region for order updates. Fix hardcoded outletId.
  - *Files*: `app/kds-display/page.tsx`, `app/components/kds/*.tsx`
  - *Complexity*: **S**

### P2 — Polish & Future

- [ ] **Task 8: KOT printing integration** — Wire KdsPrintManager and KotTicket into page. Add "Print" button per order card. Implement auto-print on new order arrival (optional setting). Update `kotPrintedAt` in database on print.
  - *Files*: `app/kds-display/page.tsx`, `app/components/kds/KdsPrintManager.tsx`, `app/components/kds/KotTicket.tsx`
  - *Complexity*: **M**

- [ ] **Task 9: All-Day counts + TAT metrics overlay** — Build overlay panels accessible from header buttons. All-day: fetch from existing `GET /api/kds/allday` endpoint, show item counts grouped by station. TAT metrics: fetch from existing `GET /api/kds/metrics`, show avg time per station with bar visualization.
  - *Files*: New `app/components/kds/KdsAllDayPanel.tsx`, new `app/components/kds/KdsMetricsPanel.tsx`
  - *Complexity*: **M**

- [ ] **Task 10: Voice callout (TTS) + swipe gestures** — Optional TTS using `window.speechSynthesis` for new orders and ready orders (toggle in settings). Swipe-right-to-bump gesture on touch devices using pointer events.
  - *Files*: New `app/lib/kds-tts.ts`, `app/components/kds/KdsOrderCard.tsx`
  - *Complexity*: **M**

---

## Dependencies

| Task | Depends On | Reason |
|------|-----------|--------|
| Task 2 | Task 1 | Keyboard shortcuts need component structure from Task 1 |
| Task 3 | Task 1 | Batch bump needs refactored bumpOrder from Task 1 |
| Task 4 | Task 1 | Incremental updates need KdsSocketProvider wired from Task 1 |
| Task 5 | Task 4 | Cancel/served events flow through Realtime from Task 4 |
| Task 7 | Task 1 | Shared timer needs component refactor from Task 1 |
| Task 8 | Task 1 | KOT printing components wired in Task 1 |
| Tasks 6, 9, 10 | None | Independent |

## Critical Path

`Task 1` → `Task 2` + `Task 3` + `Task 4` (parallel) → `Task 5` → `Task 7`

Tasks 6, 8, 9, 10 can be done in parallel with anything after Task 1.

## Estimated Effort

| Phase | Tasks | Effort |
|-------|-------|--------|
| Phase 1: Refactor + Core | Tasks 1-2 | 2-3 days |
| Phase 2: Reliability | Tasks 3-5 | 2-3 days |
| Phase 3: Admin + Polish | Tasks 6-7 | 1-2 days |
| Phase 4: Extras | Tasks 8-10 | 2-3 days |
| **Total** | **10 tasks** | **7-11 days** |

## Key Insight

**The single highest-leverage task is Task 1** — wiring existing components into page.tsx. This project has a classic problem: good components were built but never integrated. The monolithic page.tsx duplicates functionality that already exists in 10 separate, well-structured component files. Completing Task 1 alone unlocks TV mode, tablet mode, recall panel, error boundaries, mode selection, and proper state management — all features that were "built" but never shipped.

## Tasks Created
- [ ] 001.md - Wire existing components into page.tsx (parallel: false) — **CRITICAL PATH**
- [ ] 002.md - Keyboard shortcuts and audio alerts (parallel: false, depends: 001)
- [ ] 003.md - Batch bump and offline action queue (parallel: true, depends: 001)
- [ ] 004.md - Incremental Realtime updates (parallel: true, depends: 001)
- [ ] 005.md - Order cancellation display and served state (parallel: true, depends: 004)
- [ ] 006.md - Station admin UI (parallel: true, depends: none)
- [ ] 007.md - Shared timer, contrast fixes, and accessibility (parallel: true, depends: 001)
- [ ] 008.md - KOT printing integration (parallel: true, depends: 001)
- [ ] 009.md - All-Day counts and TAT metrics overlay (parallel: true, depends: none)
- [ ] 010.md - Voice callout (TTS) and swipe gestures (parallel: true, depends: 001)

Total tasks: 10
Parallel tasks: 8 (can run alongside others after dependencies met)
Sequential tasks: 2 (001 is the critical blocker; 002 depends on 001)
Estimated total effort: 48-69 hours
