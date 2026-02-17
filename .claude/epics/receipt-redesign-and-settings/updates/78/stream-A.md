---
issue: 78
stream: Receipt Layout Rewrite
started: 2026-02-17T03:19:38Z
status: completed
---

# Stream A: Receipt Layout Rewrite

## Completed
- Rewrote ReceiptDialog.tsx with 6 clean sections: Header, Order Info, Items Table, Totals, Payment, Footer
- Used inline styles for print reliability (Tailwind classes don't always apply in print)
- Proper visual hierarchy: dashed separators between sections, bold TOTAL with solid border
- Added social media handles extraction and display in footer
- Added order format support using settings.orderFormat
- Fixed QR code rendering with explicit black-on-white colors
- Build passes with 0 errors

## Notes
- Combined issues #78 and #79 work into single rewrite since they modify the same file
- Social media, QR code, and order format are all wired in
