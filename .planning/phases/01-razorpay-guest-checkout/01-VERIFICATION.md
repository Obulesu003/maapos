---
phase: 01-razorpay-guest-checkout
verified: 2026-03-06T10:15:38Z
status: passed
score: 12/12 must-haves verified
re_verification: false
gaps: []
human_verification:
  - test: "Open guest cart page in browser, select 'Pay Online (Razorpay)', submit form"
    expected: "Razorpay modal opens in-page without navigating away; payment completes; order appears with paymentStatus='completed'"
    why_human: "Razorpay modal interaction requires a live browser session with valid Razorpay test keys"
  - test: "Open guest cart page with no Razorpay key configured (NEXT_PUBLIC_RAZORPAY_KEY_ID unset)"
    expected: "Razorpay payment button is hidden; only Cash option is visible"
    why_human: "Conditional rendering based on env-var state requires runtime environment"
  - test: "Fill cart, leave address/notes field blank, submit Cash order"
    expected: "Order submits successfully without validation error on the textarea"
    why_human: "HTML required attribute presence must be confirmed via browser form validation"
---

# Phase 1: Razorpay Guest Checkout Verification Report

**Phase Goal:** Integrate Razorpay payment modal into the guest checkout flow and fix all identified bugs in the guest menu/cart pages.
**Verified:** 2026-03-06T10:15:38Z
**Status:** passed
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|---------|
| 1 | Recommended component calls onAdd with both product AND variant arguments | VERIFIED | `onClick={() => onAdd(product, 'pack')}` at line 39 of Recommended.tsx; prop type `onAdd: (product: Product, variant: 'pack' \| 'piece') => void` |
| 2 | GuestMenuGrid renders without React hydration errors (has 'use client') | VERIFIED | `'use client';` is the first line of GuestMenuGrid.tsx |
| 3 | Menu page loads cart from localStorage only once, without race condition | VERIFIED | Single `useEffect` call at line 30 of menu/page.tsx; synchronous localStorage read before async `loadData()` |
| 4 | Payment settings API returns razorpay_enabled and razorpay_key_id fields | VERIFIED | All 3 response paths in settings/payment/route.ts include `razorpay_enabled: !!razorpayKeyId` and `razorpay_key_id: razorpayKeyId` |
| 5 | Unauthenticated POST to /api/guest/payments/create-order returns a Razorpay order ID | VERIFIED | Route exports `POST` with no `withApiAuth`; returns `{ razorpayOrderId: rzpOrder.id, amount, currency, keyId }` |
| 6 | Invalid signatures return 400 with success: false | VERIFIED | verify/route.ts line 37-40: `jsonResponse({ success: false, verified: false, ... }, 400)` |
| 7 | Requests exceeding rate limit return 429 | VERIFIED | Both routes call `checkRateLimit` from shared `_rate-limit.ts`; create-order: 5/min, verify: 10/min |
| 8 | RAZORPAY_KEY_SECRET never appears in client-side response | VERIFIED | create-order response body contains only `razorpayOrderId`, `amount`, `currency`, `keyId`; `keySecret` used only for Authorization header |
| 9 | Guest can select Cash or Pay via Razorpay as payment method | VERIFIED | cart/page.tsx: `paymentMethod` state type `'Cash' \| 'Razorpay'`; two buttons render conditionally |
| 10 | Successful Razorpay payment creates order with paymentStatus='completed' and razorpay_payment_id stored | VERIFIED | `submitOrder('completed', paymentData.razorpay_payment_id)` called only inside `onSuccess` callback (line 155) |
| 11 | Cart total is reactive — updates when cart items change | VERIFIED | `const cartTotal = cart.reduce(...)` is a derived `const`, not a `useState`; recomputes on every render |
| 12 | UPI navigation-away bug is gone (window.location.href removed) | VERIFIED | `grep "window.location.href"` returns empty for cart/page.tsx |

**Score:** 12/12 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `apps/web_dashboard/app/guest/menu/components/Recommended.tsx` | Recommended carousel with correct onAdd(product, variant) signature | VERIFIED | Exists, substantive (51 lines), wired via `onAdd={handleAddToCart}` at menu/page.tsx line 194 |
| `apps/web_dashboard/app/guest/menu/components/GuestMenuGrid.tsx` | Client component for product grid | VERIFIED | Exists, first line is `'use client';`, wired at menu/page.tsx line 212 |
| `apps/web_dashboard/app/guest/menu/page.tsx` | Menu page with single merged cart useEffect | VERIFIED | Exists; one useEffect call (line 30); cart loaded synchronously before async fetch |
| `apps/web_dashboard/app/api/settings/payment/route.ts` | Public payment settings including Razorpay key | VERIFIED | Exists; all 3 response code paths include `razorpay_enabled` and `razorpay_key_id` |
| `apps/web_dashboard/app/api/guest/payments/create-order/route.ts` | Public guest Razorpay order creation endpoint | VERIFIED | Exists, exports `POST`, no auth middleware, returns `razorpayOrderId` |
| `apps/web_dashboard/app/api/guest/payments/verify/route.ts` | Public guest payment signature verification endpoint | VERIFIED | Exists, exports `POST`, uses `crypto.timingSafeEqual` |
| `apps/web_dashboard/app/guest/hooks/useRazorpay.ts` | Hook that loads Razorpay script and returns openRazorpay function | VERIFIED | Exists; loads `checkout.razorpay.com/v1/checkout.js`; calls create-order then verify |
| `apps/web_dashboard/app/guest/cart/page.tsx` | Full cart checkout page with Razorpay integration and all bugs fixed | VERIFIED | Exists; imports `useRazorpay`; Cash/Razorpay selector; derived cartTotal; optional textarea; outletId from localStorage |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `menu/page.tsx` | `Recommended.tsx` | `onAdd` prop | WIRED | Line 194: `onAdd={handleAddToCart}`; handleAddToCart signature `(product, variant = 'pack')` |
| `cart/page.tsx` | `/api/settings/payment` | fetch in useEffect | WIRED | Line 50-57: `fetch('/api/settings/payment?outletId=...')` reads `razorpay_enabled` |
| `cart/page.tsx` | `useRazorpay` hook | import + usage | WIRED | Line 10 import; line 27 destructure; line 147 `openRazorpay({...})` call |
| `useRazorpay.ts` | `/api/guest/payments/create-order` | fetch POST in openRazorpay | WIRED | Line 56: `fetch('/api/guest/payments/create-order', ...)` |
| `useRazorpay.ts` | `/api/guest/payments/verify` | fetch POST in Razorpay success handler | WIRED | Line 90: `fetch('/api/guest/payments/verify', ...)` inside `handler:` callback |

### Requirements Coverage

| Requirement | Source Plan | Description (derived from must-haves) | Status |
|-------------|-------------|---------------------------------------|--------|
| GUEST-01 | 01-01-PLAN | Recommended component onAdd signature correct; GuestMenuGrid has 'use client' | SATISFIED |
| GUEST-02 | 01-01-PLAN | Menu page has single merged useEffect; payment settings API returns razorpay fields | SATISFIED |
| GUEST-03 | 01-02-PLAN | Public guest create-order and verify API routes with rate limiting and no auth | SATISFIED |
| GUEST-04 | 01-03-PLAN | Cart page has Cash/Razorpay selector; Razorpay modal flow; order only after verified payment | SATISFIED |
| GUEST-05 | 01-03-PLAN | All remaining bugs fixed: reactive cartTotal, optional address, outletId from localStorage, WhatsApp conditional, error inline | SATISFIED |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| None found | — | — | — | — |

No TODOs, FIXMEs, empty implementations, placeholder returns, or stub handlers found in any phase 1 artifacts.

### Human Verification Required

#### 1. Razorpay Modal End-to-End Flow

**Test:** With valid Razorpay test keys in `.env.local`, add items to guest cart, select "Pay Online (Razorpay)", complete payment using Razorpay test card 4111 1111 1111 1111.
**Expected:** Modal opens in-page; on completion, order is created with `paymentStatus='completed'` and `razorpay_payment_id` recorded; cart clears; page navigates back.
**Why human:** The Razorpay SDK modal lifecycle (`ondismiss`, `payment.failed`, `handler`) requires a live browser session.

#### 2. Razorpay Button Visibility Toggle

**Test:** Unset `NEXT_PUBLIC_RAZORPAY_KEY_ID` in `.env.local`, restart dev server, open guest cart.
**Expected:** Only the "Cash" button is visible; "Pay Online (Razorpay)" button does not appear.
**Why human:** `razorpay_enabled` is driven by a runtime env-var check that cannot be grepped.

#### 3. Optional Address Field

**Test:** Fill name and phone, leave address/notes blank, submit Cash order.
**Expected:** Order submits without browser validation error on the notes textarea.
**Why human:** HTML `required` attribute enforcement is a browser behavior.

### Gaps Summary

No gaps found. All 12 must-have truths are verified in the codebase. All artifacts exist, are substantive, and are wired to their consumers. All key links are confirmed active. Requirements GUEST-01 through GUEST-05 are fully satisfied by the implementation.

---

_Verified: 2026-03-06T10:15:38Z_
_Verifier: Claude (gsd-verifier)_
