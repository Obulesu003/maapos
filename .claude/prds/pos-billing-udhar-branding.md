---
name: pos-billing-udhar-branding
description: Fix POS billing calculations (inclusive GST), wire Udhar/Khata with realtime subscriptions, receipt branding from admin settings, and add Brand Management admin section
status: backlog
created: 2026-02-17T00:40:57Z
---

# PRD: POS Billing, Udhar Realtime, Receipt Branding & Brand Management

## Executive Summary

This PRD addresses four interconnected issues in the MAA POS system:

1. **POS Billing Fixes** — GST is inclusive in menu prices (5% already baked in). The system must reverse-calculate GST from the total, not add it on top. Tax breakdown (CGST 2.5% + SGST 2.5%) must appear on receipts.
2. **Udhar/Khata Realtime** — The credit (udhar) system has broken data retrieval, incorrect field mapping, and no live updates. Needs Supabase Realtime subscriptions so changes reflect instantly across all open tabs.
3. **Receipt Branding** — Receipts must pull all branding from outlet settings (name, logo, address, phone, GST number, FSSAI). Currently partially wired.
4. **Brand Management Admin Section** — New admin settings tab where outlet owners configure: name, logo (upload + URL), address, phone, GST, FSSAI, order number format (customizable template), operating timings, custom menu link with branded QR code generation, and social media links.

## Problem Statement

### Why Now
- **Billing errors**: Customers are being charged wrong amounts. GST is double-counted (added on top of prices that already include it).
- **Udhar broken**: Outstanding balances don't display, collections don't save properly, no realtime sync between POS terminals.
- **No brand identity**: Receipts show minimal branding. Outlet owners cannot customize their brand presence (logo, FSSAI, social media, custom QR for digital menu).
- **No admin control**: No centralized place to manage outlet identity, order numbering, or digital presence.

## User Stories

### US-1: Correct GST Billing
**As a** cashier/POS operator,
**I want** the bill to correctly show GST as included in the menu price,
**So that** customers are not overcharged and the receipt is legally compliant.

**Acceptance Criteria:**
- Menu price of ₹105 shows: Subtotal ₹105, CGST ₹2.50, SGST ₹2.50, Total ₹105
- GST is reverse-calculated: `tax = total × 5/105`
- CGST and SGST always equal halves of total GST
- Cart summary, receipt dialog, and print output all show consistent numbers
- Night surcharge and discounts applied before GST extraction

### US-2: Udhar Realtime Sync
**As a** restaurant manager,
**I want** credit/udhar transactions to appear in realtime across all open tabs,
**So that** I can see payments collected by any staff member instantly without refreshing.

**Acceptance Criteria:**
- Supabase Realtime subscription on `khata_entries` table (INSERT events)
- When a payment is recorded on one terminal, all other open KhataBook pages update within 2 seconds
- Outstanding balance updates in realtime on customer cards
- POS "Collect Udhar" dialog shows current balance (not stale)
- Overdue customer list refreshes on new ledger entries
- Graceful degradation: if realtime connection drops, data still loads on page refresh

### US-3: Branded Receipts
**As a** restaurant owner,
**I want** my receipts to show my brand identity (logo, GST, FSSAI, etc.),
**So that** every customer interaction reinforces my brand and receipts are tax-compliant.

**Acceptance Criteria:**
- Receipt header shows: outlet name, logo (if configured), address, phone
- GSTIN displayed below header (if configured)
- FSSAI license number displayed (if configured)
- Order number follows the configured format template
- CGST/SGST breakdown on every receipt
- Print output matches screen preview
- "Thank you" footer with outlet name

### US-4: Brand Management Admin
**As a** restaurant owner,
**I want** a centralized settings page to manage my brand identity,
**So that** I can control how my restaurant appears on receipts, QR codes, and digital menus.

**Acceptance Criteria:**
- New "Branding" tab in Admin Settings with sections:
  - **Identity**: Name, logo (file upload to Supabase Storage + URL input), address, phone
  - **Compliance**: GST number, FSSAI license number
  - **Order Format**: Customizable template (e.g., `{PREFIX}-{DATE}-{SEQ}`) with live preview
  - **Operating Hours**: Opening/closing times per day
  - **Digital Presence**: Custom menu link URL, auto-generated QR code with brand logo overlay (client-side using qrcode.react), social media links (Instagram, Facebook, Google Maps, Zomato, Swiggy)
- Logo upload supports both Supabase Storage (direct upload) and external URL
- QR code regenerates when menu link or logo changes
- QR code downloadable as PNG
- All settings persist to outlets table (settings JSONB + new columns as needed)
- Live receipt preview showing how branding will appear

### US-5: Custom Order Number Format
**As a** restaurant owner,
**I want** to define my own order number format,
**So that** order numbers match my brand and operational needs.

**Acceptance Criteria:**
- Template variables: `{PREFIX}`, `{DATE}`, `{YYYY}`, `{MM}`, `{DD}`, `{SEQ}`, `{DAILY_SEQ}`
- Example: `MAA-{DD}{MM}-{DAILY_SEQ}` → `MAA-1702-001`
- `{SEQ}` = global auto-increment (never resets)
- `{DAILY_SEQ}` = resets to 001 each day
- Live preview in settings showing example output
- Default format: `#{SEQ}` (current behavior)
- Sequence counters stored in database (not client-side)

## Requirements

### Functional Requirements

#### FR-1: GST Calculation (Inclusive)
- All menu prices include 5% GST
- Reverse-calculate: `gst = total × 5 / 105`
- Split: CGST = gst/2, SGST = gst - CGST (avoids rounding errors)
- Display in Cart.tsx, ReceiptDialog.tsx, print-service.ts
- Use outlet's `tax_rate` setting (default 5) instead of hardcoded 5

#### FR-2: Udhar/Khata Data Fixes
- Fix field mapping: API returns `outstanding` not `outstanding_balance`
- Fix overdue threshold: `days=0` for "all customers with any balance"
- Fix borrow response: extract `data.balance_after` not `outstanding_balance`
- Fix ledger entry type field: `type` not `entry_type`

#### FR-3: Khata Realtime Subscriptions
- Subscribe to `khata_entries` INSERT events filtered by `outlet_id`
- On new entry: re-fetch affected customer's balance
- Update customer list in KhataBook page
- Update outstanding totals in dashboard
- Unsubscribe on component unmount (cleanup)

#### FR-4: Receipt Branding Integration
- Fetch all branding fields from outlet settings
- Display: name, logo, address, phone, GSTIN, FSSAI
- Order number uses configured format template
- CGST/SGST breakdown
- Footer with outlet name and optional social links

#### FR-5: Brand Management UI
- **Logo Upload**: Supabase Storage bucket `outlet-logos`, max 2MB, PNG/JPG/SVG
- **Logo URL**: Alternative text input for external URL
- **FSSAI Field**: New column in outlets table
- **Order Format Template**: Configurable with variable picker
- **Operating Timings**: 7-day schedule with open/close times
- **Menu Link + QR**: URL input, client-side QR generation with logo overlay
- **Social Media**: Instagram, Facebook, Google Maps, Zomato, Swiggy URL fields

#### FR-6: Order Number Sequencing
- New `order_sequences` table or RPC for atomic sequence generation
- Daily sequence reset logic (based on outlet timezone)
- Template rendering on order creation
- Fallback to `#{id}` if template invalid

### Non-Functional Requirements

- **Performance**: Realtime subscriptions must not degrade POS page load time
- **Reliability**: Udhar balance calculations must be consistent (use DB-side aggregation, not client-side)
- **Compliance**: GST breakdown must be legally correct for Indian tax filing
- **Print Quality**: Receipt must render correctly on 80mm thermal printers
- **Storage**: Logo uploads capped at 2MB, stored in Supabase Storage with public URL
- **QR Code**: Generated client-side using `qrcode.react`, with logo overlay via canvas compositing

## Success Criteria

| Metric | Target |
|--------|--------|
| GST calculation accuracy | 100% — matches `total × taxRate / (100 + taxRate)` |
| Udhar realtime latency | < 2 seconds for cross-tab sync |
| Receipt fields populated | All configured branding fields appear |
| Brand settings save/load | Round-trip without data loss |
| QR code generation | Renders in < 500ms client-side |
| Order number uniqueness | Zero duplicate order numbers per outlet |

## Constraints & Assumptions

### Constraints
- Supabase Realtime requires RLS policies that allow SELECT for the subscribing user
- Logo upload needs a Supabase Storage bucket (may need to create via dashboard)
- QR code with logo overlay requires canvas manipulation (client-side library)
- Order sequence must be atomic (race-safe) — needs database-level guarantee

### Assumptions
- All outlets in India (GST regime applies)
- Tax rate is configurable per outlet but defaults to 5%
- FSSAI number is optional (not all outlets have it)
- Social media links are optional
- Operating timings are for display only (don't enforce POS lockout)

## Out of Scope

- Multi-tax-rate support (e.g., different GST for alcohol vs food) — future
- Automated GST return filing / GSTR integration
- WhatsApp Business API integration for udhar reminders (edge function exists but not wired in this PRD)
- Multi-currency support beyond INR
- POS lockout based on operating hours
- Digital menu page rendering (only QR code generation, not the menu page itself)

## Dependencies

| Dependency | Type | Notes |
|------------|------|-------|
| Supabase Storage | Infrastructure | Needs `outlet-logos` bucket created |
| Supabase Realtime | Infrastructure | Already available, needs RLS SELECT policy on khata_entries |
| `qrcode.react` | npm package | Already installed (used in PaymentDialog) |
| `react-to-print` | npm package | Already installed |
| Khata edge function | Backend | Already deployed at `supabase/functions/khata/` |
| outlets table | Database | Needs new columns: fssai_number, order_format, logo_url, social_links, operating_hours |
| order_sequences | Database | New table for atomic order numbering |

## Technical Notes

### Database Changes Needed
```sql
-- outlets table extensions
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS fssai_number VARCHAR(20);
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS order_format VARCHAR(100) DEFAULT '#{SEQ}';
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{}';
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS operating_hours JSONB DEFAULT '{}';

-- Order sequencing
CREATE TABLE order_sequences (
  outlet_id UUID PRIMARY KEY REFERENCES outlets(id),
  global_seq BIGINT DEFAULT 0,
  daily_seq INT DEFAULT 0,
  last_reset_date DATE DEFAULT CURRENT_DATE
);

-- RPC for atomic next order number
CREATE FUNCTION next_order_number(p_outlet_id UUID) ...
```

### Realtime Subscription Pattern
```typescript
supabase
  .channel('khata-live')
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'khata_entries',
    filter: `outlet_id=eq.${outletId}`
  }, handleNewEntry)
  .subscribe()
```

### QR Code with Logo
```tsx
// Client-side using qrcode.react + canvas overlay
<QRCodeCanvas value={menuUrl} size={256} imageSettings={{
  src: logoUrl,
  height: 48,
  width: 48,
  excavate: true
}} />
```
