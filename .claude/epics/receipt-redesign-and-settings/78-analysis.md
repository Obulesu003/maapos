---
issue: 78
analyzed: 2026-02-17T03:19:38Z
---

# Analysis: Issue #78 — Redesign ReceiptDialog layout

## Summary

Single-file rewrite of `ReceiptDialog.tsx` to reorganize the receipt content into 6 clean visual sections with proper alignment and print-optimized CSS for 80mm thermal paper.

## Work Streams

### Stream A: Receipt Layout Rewrite (single stream)
- **Agent**: general-purpose
- **Files**: `apps/web_dashboard/app/(authenticated)/pos/components/dialogs/ReceiptDialog.tsx`
- **Scope**: Rewrite the receipt content inside `ref={componentRef}` with 6 sections: Header, Order Info, Items Table, Totals, Payment, Footer
- **Dependencies**: None — uses existing props (`order`, `onClose`) and `useOutletSettings()`

## Complexity

Low-Medium. Single file, ~180 lines. No API changes, no schema changes. Pure presentation rewrite.

## Risks

- Print alignment on 80mm thermal paper — verify in Chrome print preview
- Tailwind classes may not all apply in print mode — use inline styles where needed
