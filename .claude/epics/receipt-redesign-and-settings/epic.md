---
name: receipt-redesign-and-settings
status: backlog
created: 2026-02-17T03:06:45Z
progress: 0%
prd: .claude/prds/receipt-redesign-and-settings.md
github: https://github.com/Obulesu003/maapos/issues/77
---

# Epic: Receipt Redesign & Settings Enhancements

## Overview

Redesign the POS receipt dialog (`ReceiptDialog.tsx`) with a clean, modern layout that properly organizes header, items, totals, and footer sections. Wire up social media handles and menu QR code from existing outlet settings into the receipt footer. Format the order number using the configured `orderFormat`. Add a single "Open 24/7" toggle to the operating hours section of admin settings.

All features rely on data already stored in the `outlets` table — the work is purely presentation and wiring, with one small schema addition (`alwaysOpen` flag in the `operating_hours` JSONB).

## Architecture Decisions

| Decision | Rationale |
|----------|-----------|
| Redesign in-place (single file) | `ReceiptDialog.tsx` is 182 lines — rewrite is simpler than incremental patching |
| Keep `@page { size: 80mm auto }` print style | Thermal printer standard; no change needed |
| Extract social handles via URL parsing | Simple regex on URL pathname — handles edge cases gracefully with fallback to full URL |
| Store `alwaysOpen` inside existing `operating_hours` JSONB | No migration needed; backward-compatible — old code ignores the field |
| No changes to `print-service.ts` | PRD explicitly marks it out of scope; only the React dialog is updated |

## Technical Approach

### Receipt Redesign (ReceiptDialog.tsx)

Rewrite the receipt content into clearly separated blocks with proper print-optimized CSS:

1. **Header** — Centered logo (max 60px), restaurant name (bold, uppercase), address, phone, GSTIN, FSSAI
2. **Order Info** — Formatted order number (using `orderFormat`), date/time, table if present; separated by dashed line
3. **Items Table** — Proper column alignment (item left, qty center, price right), modifiers indented in smaller text, dashed row separators
4. **Totals** — Right-aligned amounts, surcharge/discount/tax as line items, double-line separator above bold TOTAL
5. **Payment** — Payment method, credit/udhar note with outstanding balance
6. **Footer** — "Thank you" message, menu QR code (80px, centered, "Scan for Menu" label), social media handles row

**Social media handle extraction:**
```typescript
function extractHandle(url: string): string {
  try {
    const path = new URL(url).pathname.replace(/\/$/, '');
    const handle = path.split('/').pop() || '';
    return handle ? `@${handle}` : url;
  } catch {
    return url;
  }
}
```

**Order format application:**
```typescript
function formatOrderNumber(format: string, orderNumber: string | number): string {
  if (!format) return String(orderNumber);
  const seq = String(orderNumber).replace(/\D/g, '');
  return format.replace('{SEQ}', seq.padStart(3, '0'));
}
```

### 24/7 Toggle (Settings page)

- Read `alwaysOpen` from `settings.operatingHours`
- Add toggle above the day-by-day grid
- When enabled: hide per-day time inputs, show "Open 24 Hours" badge for all days
- When disabled: restore per-day schedule (values preserved in state)
- Save via existing `updateOutletSettings()` which writes to `operating_hours` JSONB

### OperatingHours Type Update (api.ts)

Add `alwaysOpen?: boolean` to the `OperatingHours` interface alongside the existing per-day structure. The field lives at the top level of the `operating_hours` JSONB object.

## Implementation Strategy

**Phase 1 (Issues #1-#2):** Receipt redesign + feature wiring — delivers the visible customer-facing improvement
**Phase 2 (Issue #3):** Settings 24/7 toggle — independent, lower priority

Testing: Manual verification on screen preview + print preview in Chrome. Verify 80mm width doesn't overflow.

## Task Breakdown Preview

- [ ] Issue #1: Redesign ReceiptDialog layout — rewrite receipt content with clean sections, proper alignment, print-optimized CSS
- [ ] Issue #2: Wire social media, QR code, and order format into receipt — read socialLinks from settings, extract handles, render footer; ensure QR renders; format order number with orderFormat
- [ ] Issue #3: Add "Open 24/7" toggle to operating hours settings — add alwaysOpen to OperatingHours type, toggle UI in settings page, persist to JSONB

## Dependencies

| Dependency | Status | Notes |
|-----------|--------|-------|
| `react-qr-code` | Installed | Already used in current ReceiptDialog |
| `react-to-print` | Installed | Print mechanism unchanged |
| `useOutletSettings()` | Implemented | Already consumed in ReceiptDialog |
| `settings.socialLinks` | Populated by Settings page | Data exists, just not read by receipt |
| `settings.menuLinkUrl` | Populated by Branding section | Already wired, may need layout fix |
| `settings.orderFormat` | Populated by Branding section | Available via useOutletSettings |

## Success Criteria (Technical)

| Criteria | Verification |
|----------|-------------|
| Receipt renders all 6 sections in correct order | Visual inspection of screen preview |
| Social handles appear when socialLinks configured | Configure IG+FB in settings, verify receipt shows them |
| QR code scannable on print preview | Print to PDF, scan QR with phone |
| Order number uses configured format | Set `#{SEQ}` in branding, verify receipt shows `#001` style |
| 24/7 toggle persists across reload | Enable toggle, save, reload, verify toggle still on |
| No print overflow on 80mm | Print preview shows no content cut off |

## Estimated Effort

- **Issue #1** (Receipt redesign): Medium — full rewrite of ~180 line component
- **Issue #2** (Wire features): Small — add ~30 lines for social handles + order format
- **Issue #3** (24/7 toggle): Small — ~20 lines of UI + 1 line type change
- **Total**: 3 issues, can be done sequentially in one session

## Tasks Created

- [ ] #78 - Redesign ReceiptDialog layout with clean modern sections (parallel: false)
- [ ] #79 - Wire social media handles, QR code, and order format into receipt (parallel: false)
- [ ] #80 - Add Open 24/7 toggle to operating hours settings (parallel: true)

Total tasks: 3
Parallel tasks: 1 (003 can run independently)
Sequential tasks: 2 (001 → 002)
Estimated total effort: 5-7 hours
