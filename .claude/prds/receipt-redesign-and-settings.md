---
name: receipt-redesign-and-settings
description: Redesign receipt UI with clean modern layout, fix broken QR/social/order-ID features, and add 24/7 operating hours toggle
status: backlog
created: 2026-02-17T03:06:45Z
---

# PRD: Receipt Redesign & Settings Enhancements

## Executive Summary

The current receipt UI is poorly structured — content is stacked without clear visual hierarchy, making it hard to read. Several configured features (menu QR code, social media handles, order ID format) are either not rendering or not connected to settings data. Additionally, the operating hours settings lack a "24/7 open" option, forcing owners of always-open outlets to manually set every day to the same hours.

This PRD covers three areas:
1. **Receipt UI redesign** — clean, modern layout with proper alignment and visual sections
2. **Fix broken receipt features** — menu QR code, social media icons+handles, and order ID format
3. **Settings enhancement** — add a single "Open 24/7" toggle to operating hours

## Problem Statement

### Receipt UI is unreadable
The `ReceiptDialog.tsx` component stacks all content vertically without proper spacing, alignment, or visual grouping. On 80mm thermal prints, this creates a wall of text that's hard to scan. Customers can't quickly find their order total, and the restaurant's branding looks unprofessional.

### Configured features don't appear
- **Menu QR code**: The `menuLinkUrl` is saved in settings but the QR code only renders if the URL exists — the condition works, but layout issues can hide it or the URL may not be persisted correctly after the recent branding fix
- **Social media**: Settings page allows configuring Instagram, Facebook, Google Maps, Zomato, Swiggy URLs — but `ReceiptDialog.tsx` never reads `settings.socialLinks` and doesn't render any social handles
- **Order ID format**: `settings.orderFormat` (e.g., `#{SEQ}`) is configured in branding but the receipt may not be using the formatted order number

### No 24/7 option in operating hours
Restaurants that operate 24/7 must manually set open=00:00 / close=23:59 for all 7 days. There's no toggle, and it's tedious.

## User Stories

### US-1: Restaurant owner wants a professional receipt
**As a** restaurant owner, **I want** my receipts to look clean and modern **so that** customers get a professional impression of my business.

**Acceptance Criteria:**
- Receipt has clear visual sections separated by styled dividers
- Restaurant header is prominent with logo, name, and contact info
- Items table is properly aligned with columns for name, qty, and price
- Totals section is visually distinct with the grand total emphasized
- Footer contains QR code and social media handles in a compact layout
- Prints correctly on 80mm thermal paper

### US-2: Owner wants social media visible on receipts
**As a** restaurant owner who has configured social media links in settings, **I want** my Instagram, Facebook, and other handles to appear on the receipt **so that** customers can follow me online.

**Acceptance Criteria:**
- Social media handles from `settings.socialLinks` are displayed in the receipt footer
- Only platforms with configured URLs are shown (skip empty ones)
- Each handle shows a compact label (IG, FB, G, Z, S) and the extracted username/handle
- Layout is compact and doesn't bloat the receipt

### US-3: Owner wants menu QR code working on receipt
**As a** restaurant owner, **I want** the menu QR code to appear on every receipt **so that** customers can browse my digital menu.

**Acceptance Criteria:**
- QR code renders at the bottom of the receipt when `menuLinkUrl` is configured
- QR code is scannable on printed thermal receipt (appropriate size, good contrast)
- "Scan for Menu" label appears below the QR code

### US-4: Order ID format respected on receipt
**As a** restaurant owner who configured a custom order format, **I want** receipts to show the order number in my configured format (e.g., `#042`, `ORD-042`).

**Acceptance Criteria:**
- Receipt displays the order number using the format from `settings.orderFormat`
- Falls back to raw order number if format not configured

### US-5: Owner wants to set 24/7 operating hours easily
**As a** restaurant owner who operates 24/7, **I want** a single toggle to mark my outlet as always open **so that** I don't have to set hours for each day manually.

**Acceptance Criteria:**
- A toggle "Open 24/7" appears above the per-day schedule in settings
- When enabled, individual day inputs are disabled/hidden and display "Open 24 Hours"
- When disabled, the normal per-day schedule returns with previous values preserved
- The setting persists in the `operatingHours` JSONB (e.g., `{ alwaysOpen: true }`)

## Requirements

### Functional Requirements

#### FR-1: Receipt Layout Redesign
- **Header block**: Logo (centered, max 60px), restaurant name (bold), address, phone, GSTIN, FSSAI — each on its own line, centered
- **Order info block**: Order number (using formatted ID), date/time, table (if applicable) — left-aligned with light separator
- **Items block**: Clean table with dotted separators, right-aligned prices, modifier lines indented
- **Totals block**: Right-aligned amounts, subtotal/tax/discount/surcharge as line items, grand TOTAL large and bold with a double-line separator above
- **Payment block**: Payment method badge, credit note if applicable
- **Footer block**: "Thank You!" message, menu QR code (centered, 80px), social media handles row

#### FR-2: Social Media on Receipt
- Read `settings.socialLinks` in `ReceiptDialog.tsx`
- For each non-empty platform, extract display handle from URL (e.g., `https://instagram.com/myshop` → `@myshop`)
- Render as compact row: `IG: @myshop | FB: myshop`
- Maximum 3 platforms per line, wrap if more

#### FR-3: Menu QR Code Fix
- Ensure `settings.menuLinkUrl` is read and QR renders
- QR code size: 80px for thermal print
- Label: "Scan for Menu" below QR
- Black QR on white background for maximum print contrast

#### FR-4: Order ID Format
- Use `settings.orderFormat` to format the order number displayed on receipt
- Replace `{SEQ}` placeholder with the actual order sequence number
- If no format configured, display raw order number

#### FR-5: 24/7 Toggle in Operating Hours Settings
- Add `alwaysOpen: boolean` field to `operatingHours` in `OutletSettings`
- Settings UI: toggle above the day-by-day schedule
- When `alwaysOpen` is true, skip rendering individual day rows (or show them disabled as "24 Hours")
- Persist via existing `updateOutletSettings()` → `operating_hours` JSONB

### Non-Functional Requirements

- **Print quality**: Receipt must be legible on standard 80mm thermal paper at 203 DPI
- **Performance**: Receipt dialog should render in <200ms
- **Backward compatibility**: Existing receipts/orders not affected; changes are presentation-only
- **Responsive preview**: Receipt preview in the dialog should look correct on screen before printing

## Success Criteria

| Metric | Target |
|--------|--------|
| Receipt renders all configured features (QR, social, order ID) | 100% when settings are populated |
| Thermal print output is properly aligned | No overflow or cut-off on 80mm paper |
| Social media handles visible when configured | All non-empty platforms shown |
| 24/7 toggle persists across page reloads | Setting saved to backend JSONB |
| Receipt render time | < 200ms |

## Constraints & Assumptions

- **Thermal printer width**: 80mm (standard POS receipt paper) — all content must fit within ~48 characters monospace or use proportional styling
- **QR code library**: `react-qr-code` is already installed and used
- **Print method**: `react-to-print` library used for browser print dialog
- **Settings persistence**: Uses existing `outlets.settings` JSONB column and `updateOutletSettings()` API
- **Social media extraction**: Simple URL parsing to get handle — not guaranteed for all URL formats

## Out of Scope

- Receipt email/SMS delivery
- Multi-language receipt support
- Custom receipt templates (drag-and-drop builder)
- Receipt logo upload (already exists in branding settings)
- Payment QR code on receipt (UPI pay QR — separate feature)
- Changes to `print-service.ts` HTML generation (only fixing the React `ReceiptDialog`)

## Dependencies

| Dependency | Status |
|-----------|--------|
| `react-qr-code` package | Already installed |
| `react-to-print` package | Already installed |
| `useOutletSettings()` hook | Already implemented |
| `settings.socialLinks` data | Already saved by Settings page |
| `settings.menuLinkUrl` data | Already saved by Branding section |
| `settings.orderFormat` data | Already saved by Branding section |
| `outlets.operating_hours` JSONB | Already exists, needs `alwaysOpen` field |

## Files Likely Modified

| File | Change |
|------|--------|
| `apps/web_dashboard/app/(authenticated)/pos/components/dialogs/ReceiptDialog.tsx` | Complete redesign of receipt layout, add social media, fix QR, use order format |
| `apps/web_dashboard/app/(authenticated)/admin/settings/page.tsx` | Add 24/7 toggle to operating hours section |
| `apps/web_dashboard/app/lib/api.ts` | Ensure `operatingHours` supports `alwaysOpen` field |
