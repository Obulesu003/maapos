---
issue: 56
title: i18n, Accessibility & UI Polish
analyzed: 2026-02-16T16:01:04Z
estimated_hours: 18
parallelization_factor: 3.0
---

# Parallel Work Analysis: Issue #56

## Overview
Three parallel workstreams: (1) i18n with next-intl — extract strings, en/hi translations, locale formatting. (2) WCAG 2.1 AA accessibility — keyboard nav, focus traps, ARIA, screen reader support. (3) UI polish — error boundaries, loading skeletons, toast replacing alert(), responsive fixes.

## Parallel Streams

### Stream A: Internationalization (i18n)
**Scope**: Configure next-intl, create message files (en/hi), extract all hardcoded POS strings, language switcher, currency/date/number formatting by locale, RTL CSS foundation
**Files**:
- `apps/web_dashboard/messages/en/*.json` (new)
- `apps/web_dashboard/messages/hi/*.json` (new)
- `apps/web_dashboard/messages/index.ts` (new)
- `apps/web_dashboard/app/lib/i18n.ts` (extend)
- `apps/web_dashboard/app/lib/i18n-provider.tsx` (extend)
- ALL POS components (string extraction)
**Agent Type**: frontend-specialist
**Can Start**: immediately
**Estimated Hours**: 7
**Dependencies**: none

### Stream B: Accessibility (a11y)
**Scope**: Keyboard navigation, shortcuts (Esc, Enter, F2, F8), focus traps in modals, ARIA live regions, screen reader announcements, color contrast fixes, skip nav, high contrast mode, font size settings
**Files**:
- `apps/web_dashboard/app/lib/hooks/useKeyboardShortcuts.ts` (new)
- `apps/web_dashboard/app/lib/hooks/useFocusTrap.ts` (new)
- ALL dialog components (ARIA attributes, focus trap)
- `apps/web_dashboard/app/(authenticated)/pos/page.tsx` (keyboard shortcuts)
- `apps/web_dashboard/app/(authenticated)/pos/components/Cart.tsx` (ARIA live region)
**Agent Type**: frontend-specialist
**Can Start**: immediately
**Estimated Hours**: 6
**Dependencies**: none

### Stream C: UI Polish
**Scope**: Error boundaries per POS section, loading skeletons, toast notifications replacing alert(), responsive fixes (night badge mobile, table selector overflow), lazy image loading, consistent animation timing
**Files**:
- `apps/web_dashboard/app/(authenticated)/pos/page.tsx` (error boundaries, lazy imports)
- `apps/web_dashboard/app/(authenticated)/pos/components/MenuGrid.tsx` (lazy images, skeletons)
- `apps/web_dashboard/app/lib/toast-context.tsx` (extend/use)
- Various POS components (replace alert() with toast)
**Agent Type**: frontend-specialist
**Can Start**: immediately
**Estimated Hours**: 5
**Dependencies**: none

## Coordination Points

### Shared Files
- `apps/web_dashboard/app/(authenticated)/pos/page.tsx` — All 3 streams modify (coordinate carefully)
- `apps/web_dashboard/app/(authenticated)/pos/components/MenuGrid.tsx` — Streams A & C both modify
- Dialog components — Streams A (string extraction) & B (ARIA/focus) both modify

### Sequential Requirements
1. i18n string extraction should happen before a11y adds ARIA labels (or coordinate)
2. Error boundaries (C) should wrap components before other changes

## Conflict Risk Assessment
- **High Risk**: Multiple streams modifying same POS components. Strong coordination needed.

## Parallelization Strategy
**Recommended Approach**: hybrid
All 3 streams can start simultaneously but need strict file-level coordination. Recommended: Stream C commits first (structural changes like error boundaries), then A and B work on component internals.

## Expected Timeline

With parallel execution:
- Wall time: ~7 hours (max stream = A at 7h)
- Total work: 18 hours
- Efficiency gain: 61%

Without parallel execution:
- Wall time: 18 hours

## Notes
- High overlap on POS components means agents must coordinate commits carefully. Consider having each stream work on non-overlapping files first, then synchronize for shared files.
- Prior commits already set up i18n.ts and i18n-provider.tsx foundations.
