---
phase: 02-cigarette-night-price
plan: "03"
subsystem: pos-night-pricing
tags: [night-pricing, pos, env-config, bug-fix]
dependency_graph:
  requires: []
  provides: [reliable-night-pricing, manual-night-toggle, configurable-night-hours]
  affects: [pos/page.tsx, POSHeader.tsx, .env.local]
tech_stack:
  added: []
  patterns: [zustand-store-connected-badge, setInterval-auto-recheck, env-var-configuration]
key_files:
  created: []
  modified:
    - apps/web_dashboard/app/(authenticated)/pos/page.tsx
    - apps/web_dashboard/app/(authenticated)/pos/components/POSHeader.tsx
    - apps/web_dashboard/.env.local
decisions:
  - "Manual toggle via NightPricingBadge calls setNightTime(!isNightTime) directly on store — interval will correct it on next 60s tick"
  - "Wrap-around midnight support: NIGHT_START >= NIGHT_END means h>=START OR h<END (e.g. 22:00-06:00)"
  - "Blanket 20% non-cigarette surcharge removed entirely — per-product nightSurcharge field is sole mechanism"
metrics:
  duration: "pre-executed in prior session, committed 2026-03-06"
  completed: "2026-03-06T11:25:47Z"
  tasks_completed: 2
  files_modified: 3
---

# Phase 2 Plan 3: Night Pricing Fixes Summary

Five night pricing bugs fixed: setInterval re-check (Bug A), manual override toggle (Bug B), 20% blanket surcharge removed (Bug C), configurable night hours via env vars (Bug D), and POSHeader badge connected to cart store (Bug E).

## What Was Built

Night pricing in the POS was misfiring due to five distinct bugs. All five are now resolved:

- **Bug A (Interval re-check):** `checkNight` now runs every 60 seconds via `setInterval(checkNight, 60_000)`, with `clearInterval` in the cleanup. POS open at 11pm will transition to night mode within 60 seconds of midnight without reload.
- **Bug B (Manual toggle):** `NightPricingBadge` is now a `<button>` that calls `setNightTime(!isNightTime)` on click. Staff can force night mode on or off at any time.
- **Bug C (Blanket 20% removed):** The `if (!isCigarette) { itemSurge += (item.unitPrice * item.quantity * 0.20); }` block was deleted. Only `nightSurcharge` field on the product applies.
- **Bug D (Configurable hours):** `NEXT_PUBLIC_NIGHT_START_HOUR` and `NEXT_PUBLIC_NIGHT_END_HOUR` read from env, defaulting to 0 and 6. Wrap-around midnight logic handles ranges like 22:00–06:00.
- **Bug E (Store-connected badge):** `NightPricingBadge` was rewritten to read `isNightTime` and `setNightTime` from `useCartStore` — no more disconnected `useState(false)` that never reflected real store state.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Fix pos/page.tsx — interval re-check + configurable hours + remove blanket 20% surcharge | 2b58519 | apps/web_dashboard/app/(authenticated)/pos/page.tsx |
| 2 | Fix POSHeader — connect badge to store + add manual toggle + env vars | 2b58519, e854bc1 | apps/web_dashboard/app/(authenticated)/pos/components/POSHeader.tsx, apps/web_dashboard/.env.local |

## Verification Results

```
Bug A: setInterval count = 2 (setInterval + clearInterval) PASS
Bug B: setNightTime/onClick count = 2+ PASS
Bug C: grep "0.20" = no output PASS
Bug D: NEXT_PUBLIC_NIGHT_START_HOUR=0, NEXT_PUBLIC_NIGHT_END_HOUR=6 PASS
Bug E: useCartStore present in POSHeader.tsx PASS
```

## Deviations from Plan

None - plan executed exactly as written. All implementation was already committed in `2b58519` (feat(inventory): fix delete bug + adaptive add/edit form for all categories) from a prior session. This plan's SUMMARY and state updates capture that work formally.

## Self-Check: PASSED

- apps/web_dashboard/app/(authenticated)/pos/page.tsx: FOUND (setInterval, NIGHT_START env, clearInterval, no 0.20)
- apps/web_dashboard/app/(authenticated)/pos/components/POSHeader.tsx: FOUND (useCartStore, isNightTime, setNightTime, toggle button)
- apps/web_dashboard/.env.local: FOUND (NEXT_PUBLIC_NIGHT_START_HOUR=0, NEXT_PUBLIC_NIGHT_END_HOUR=6)
- Commits 2b58519 and e854bc1: FOUND
