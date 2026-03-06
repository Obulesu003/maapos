---
phase: 01-razorpay-guest-checkout
plan: 02
subsystem: payments-api
tags: [razorpay, guest-checkout, api-routes, rate-limiting, hmac]
dependency_graph:
  requires: []
  provides: [guest-create-order-api, guest-verify-api]
  affects: [apps/web_dashboard/app/guest/cart/page.tsx]
tech_stack:
  added: []
  patterns: [shared-helper-imports, timing-safe-comparison, in-memory-rate-limiting]
key_files:
  created:
    - apps/web_dashboard/app/api/guest/payments/create-order/route.ts
    - apps/web_dashboard/app/api/guest/payments/verify/route.ts
  modified: []
key_decisions:
  - "Reused shared _helpers.ts and _rate-limit.ts from payments/ to avoid code duplication"
  - "Rate limit set to 5/min for create-order (stricter than authenticated 10/min) and 10/min for verify"
  - "guest verify route does not write to payment_transactions DB — signature-only verification"
metrics:
  duration: "2m"
  completed: 2026-03-06T10:04:15Z
  tasks_completed: 2
  files_created: 2
  files_modified: 0
---

# Phase 01 Plan 02: Guest Razorpay Payment API Routes Summary

Two public (unauthenticated) Next.js App Router API routes for guest Razorpay payment flow — create-order with 5/min rate limit and verify with HMAC SHA256 timingSafeEqual check.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Create guest create-order API route | 0039bfb | apps/web_dashboard/app/api/guest/payments/create-order/route.ts |
| 2 | Create guest verify API route | 6016845 | apps/web_dashboard/app/api/guest/payments/verify/route.ts |

## What Was Built

### POST /api/guest/payments/create-order

Public endpoint that creates a Razorpay order for unauthenticated guests:
- Rate limited to 5 requests/IP/minute (stricter than staff route)
- Validates: `amount` (number, 1-100000 INR), `guestPhone` (10-digit string), `guestName` (non-empty), `outletId` (non-empty)
- Creates Razorpay order via Razorpay API using shared helpers
- Returns `{ razorpayOrderId, amount, currency, keyId }` — keySecret is never included in response
- Returns 400 for validation failures, 502 on Razorpay API error, 429 on rate limit

### POST /api/guest/payments/verify

Public endpoint that verifies Razorpay payment HMAC signature:
- Rate limited to 10 requests/IP/minute
- Validates presence of `razorpay_payment_id`, `razorpay_order_id`, `razorpay_signature`
- Computes HMAC SHA256: `HMAC(keySecret, "${order_id}|${payment_id}")`
- Uses `crypto.timingSafeEqual` to prevent timing attacks
- Returns `{ success: true, verified: true, razorpay_payment_id }` on valid signature
- Returns 400 with `{ success: false, verified: false }` on invalid signature
- Does NOT write to payment_transactions table (guests have no DB records)

## Deviations from Plan

The route files already existed with a different implementation (inline rate limiter, direct env var access). They were replaced to match the plan's specification:

**[Rule 1 - Bug] Replaced inline rate limiter with shared _rate-limit helper**
- Found during: Task 1 (existing file had inline implementation)
- Issue: Existing create-order had 10/min limit, not 5/min; no outletId validation; inline helpers instead of shared ones
- Fix: Rewrote to use `checkRateLimit` from `_rate-limit.ts` and `getRazorpayConfig`/`razorpayAuthHeader`/`errorResponse`/`jsonResponse` from `_helpers.ts`
- Files modified: apps/web_dashboard/app/api/guest/payments/create-order/route.ts, apps/web_dashboard/app/api/guest/payments/verify/route.ts

## Verification

- Both files exist under apps/web_dashboard/app/api/guest/payments/
- TypeScript compiles without errors for both new files (pre-existing errors in unrelated files are out of scope)
- Neither file imports or uses withApiAuth middleware
- create-order returns keyId (public key) but not keySecret
- verify route uses crypto.timingSafeEqual for timing-safe comparison

## Self-Check: PASSED

- apps/web_dashboard/app/api/guest/payments/create-order/route.ts: FOUND
- apps/web_dashboard/app/api/guest/payments/verify/route.ts: FOUND
- commit 0039bfb: FOUND
- commit 6016845: FOUND
