---
name: pos-billing-udhar-branding
status: backlog
created: 2026-02-17T00:42:52Z
progress: 0%
prd: .claude/prds/pos-billing-udhar-branding.md
github: [Will be updated when synced to GitHub]
---

# Epic: POS Billing, Udhar Realtime, Receipt Branding & Brand Management

## Overview

Extend the MAA POS system with: (a) Supabase Realtime subscriptions for the Udhar/Khata system so credit transactions sync live across terminals, (b) a Brand Management admin tab for outlet identity configuration (logo, FSSAI, order format, timings, QR menu link, social media), (c) atomic order number sequencing with customizable templates, and (d) wire new branding fields into receipts and the API layer.

**Already completed (previous session):** GST inclusive calculation (`total * 5/105`), CGST/SGST receipt breakdown, GSTIN on receipts, Khata field mapping fixes (`days=0`, `outstanding` mapping, `type` field fix).

## Architecture Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Realtime engine | Supabase Realtime (postgres_changes) | Already available, zero infra cost, filter by outlet_id |
| Logo storage | Supabase Storage + URL fallback | User chose both options; Storage for reliability, URL for flexibility |
| QR generation | Client-side `qrcode.react` with `imageSettings` | Already installed, no server cost, instant rendering |
| Order sequencing | DB-level RPC with advisory lock | Race-safe atomic increment, daily reset via date comparison |
| Branding storage | outlets table columns + settings JSONB | Simple columns for indexed fields (fssai, logo_url, order_format), JSONB for structured data (social_links, operating_hours) |

## Technical Approach

### Database (Migration SQL)
- `ALTER TABLE outlets` — add `fssai_number`, `logo_url`, `order_format`, `social_links`, `operating_hours`
- `CREATE TABLE order_sequences` — per-outlet global_seq, daily_seq, last_reset_date
- `CREATE FUNCTION next_order_number(p_outlet_id)` — atomic sequence generation with daily reset
- RLS policy on `khata_entries` for Realtime SELECT access

### Frontend
- **Brand Management Tab** in `admin/settings/page.tsx` — 5 sections: Identity, Compliance, Order Format, Hours, Digital Presence
- **Logo upload** — Supabase Storage client upload to `outlet-logos` bucket + URL input toggle
- **QR code** — `QRCodeCanvas` with `imageSettings.src` for logo overlay, download via canvas.toDataURL
- **Order format preview** — live template rendering with sample values
- **Khata Realtime** — Supabase channel subscription in `khata-book/page.tsx`, auto-refresh on INSERT
- **Receipt updates** — add FSSAI, formatted order number, logo to ReceiptDialog + print-service
- **API layer** — extend `OutletSettings` interface, add `getNextOrderNumber()`, `uploadOutletLogo()`

### Integration Points
- POS order creation calls `next_order_number` RPC instead of using raw DB id
- ReceiptDialog reads full branding from `useOutletSettings` hook (already used)
- Khata page subscribes to realtime channel on mount, unsubscribes on unmount

## Task Breakdown Preview

- [ ] **Task 1: Database migration** — outlets columns, order_sequences table, next_order_number RPC, khata RLS for realtime
- [ ] **Task 2: API layer updates** — OutletSettings interface (fssai, logo, social, hours, orderFormat), getNextOrderNumber, uploadOutletLogo, updateBrandSettings
- [ ] **Task 3: Khata realtime subscriptions** — Supabase Realtime channel in khata-book page, auto-refresh customer list + balances on INSERT
- [ ] **Task 4: Brand Management admin tab** — New "Branding" tab with Identity, Compliance, Order Format, Operating Hours, Digital Presence sections
- [ ] **Task 5: Logo upload component** — Supabase Storage upload + URL input toggle, preview, size validation
- [ ] **Task 6: QR code generator** — Menu link QR with brand logo overlay, PNG download button
- [ ] **Task 7: Order number integration** — POS calls next_order_number on order creation, receipt shows formatted number
- [ ] **Task 8: Receipt branding updates** — Wire FSSAI, logo, formatted order number into ReceiptDialog + print-service

## Dependencies

| Dependency | Status | Action Needed |
|------------|--------|---------------|
| Supabase Storage | Needs setup | Create `outlet-logos` bucket via Supabase dashboard |
| Supabase Realtime | Available | Enable for khata_entries table (add RLS SELECT policy) |
| `qrcode.react` | Installed | Already in node_modules (used in PaymentDialog) |
| `react-to-print` | Installed | Already in node_modules |
| Khata edge function | Deployed | No changes needed |
| GST calculation | Done | Completed in previous session |

## Success Criteria (Technical)

- Khata realtime: new ledger entry appears on all open tabs within 2s
- Order numbers: zero duplicates under concurrent POS terminals (verified by DB constraint)
- Brand settings: full round-trip save/load without data loss
- QR code: renders < 500ms with logo overlay
- Receipt: all configured branding fields present in both screen + print
- Build: `npm run build` passes with zero new errors

## Estimated Effort

- **Task 1** (DB migration): Small — straightforward SQL
- **Tasks 2-3** (API + Realtime): Medium — wiring + subscription lifecycle
- **Tasks 4-6** (Brand Management UI): Large — most UI-heavy work (admin tab, logo upload, QR)
- **Tasks 7-8** (Order numbers + Receipt): Medium — integration across POS + receipt

**Critical path:** Task 1 (DB) → Task 2 (API) → Tasks 3-8 (parallel frontend work)

## Tasks Created
- [ ] 001.md - Database migration — branding columns, order sequences, khata RLS (parallel: false)
- [ ] 002.md - API layer — OutletSettings branding fields, order number, logo upload (parallel: false, depends: 001)
- [ ] 003.md - Khata realtime subscriptions — live cross-tab sync (parallel: true, depends: 001)
- [ ] 004.md - Brand Management admin tab — Identity, Compliance, Hours, Digital Presence (parallel: true, depends: 002)
- [ ] 005.md - Logo upload component — Supabase Storage + URL input (parallel: true, depends: 002, 004)
- [ ] 006.md - QR code generator — branded menu QR with logo overlay + download (parallel: true, depends: 004)
- [ ] 007.md - Order number integration — POS uses next_order_number RPC (parallel: true, depends: 001, 002)
- [ ] 008.md - Receipt branding — FSSAI, logo, formatted order number in receipt + print (parallel: true, depends: 002, 007)

Total tasks: 8
Parallel tasks: 6 (003-008)
Sequential tasks: 2 (001, 002)
Estimated total effort: 19-21 hours
