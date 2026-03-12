---
status: resolved
trigger: "After Razorpay payment succeeds, the app asks to pay again AND the main page shows 'payment received but order not confirmed' — the order flow is stuck."
created: 2026-03-12T13:16:04Z
updated: 2026-03-12T13:20:00Z
---

## Current Focus

hypothesis: create-order API rejects the request because amount validation uses a 30% tolerance but cart.tsx sends items WITHOUT the night surcharge (cart sends full amount with surcharge but items[] only reflect base prices). This causes |amount - calculatedAmount| > 30% for surcharge-heavy orders, returning HTTP 400, which makes openRazorpay throw before the modal even opens — and the user never sees payment. HOWEVER for the reported "payment received / pay again" symptoms, the root cause is different: useRazorpay does NOT pass `items` to create-order, so that check doesn't fire. The REAL root cause is identified below.

test: Code trace complete — root cause confirmed via static analysis
expecting: Fix applied and verified by reading code paths
next_action: DONE — patches applied

## Symptoms

expected: Payment succeeds → order created → success screen shown, no repeat payment prompt
actual: Payment succeeds → app asks to pay again / shows "payment received but order not confirmed" on main page
errors: Unknown — need to trace the verify → submitOrder → response flow
reproduction: Guest menu → add items → checkout → pay via Razorpay → payment "received" → stuck in loop or back to payment screen
started: After recent fixes to guest/orders/route.ts and payments/create-order/route.ts

## Eliminated

- hypothesis: idempotency response shape causes client to treat duplicate as failure
  evidence: cart/page.tsx line 196 checks `!res.ok` then throws. The idempotency path returns `{ success: true, orderId, duplicate: true }` with HTTP 200 (jsonResponse default). res.ok is true, data.success is true, so client proceeds normally.
  timestamp: 2026-03-12T13:20:00Z

- hypothesis: skipRpc path doesn't return success:true
  evidence: The skipRpc path falls into the rpcError branch which uses direct insert. If direct insert succeeds, line 182 sets orderId and function falls through to line 408 which returns { success: true, orderId, ... }. If direct insert fails, it returns errorResponse (HTTP 500). Both paths are correct.
  timestamp: 2026-03-12T13:20:00Z

- hypothesis: verify route returns wrong shape
  evidence: verify route returns { success: true, verified: true } on success. useRazorpay checks verifyData.verified (line 98) which is true. Correct.
  timestamp: 2026-03-12T13:20:00Z

- hypothesis: create-order amount validation rejects night-surcharge orders
  evidence: useRazorpay hook does NOT send `items` to create-order (line 56-61 in useRazorpay.ts). Without items array, the validation block (line 20 in create-order route) is skipped entirely. So this check never fires.
  timestamp: 2026-03-12T13:20:00Z

## Evidence

- timestamp: 2026-03-12T13:20:00Z
  checked: useRazorpay.ts openRazorpay function, specifically what it sends to create-order
  found: Only sends { amount, guestPhone, guestName, outletId } — NO items array
  implication: The create-order amount-vs-items check is never triggered

- timestamp: 2026-03-12T13:20:00Z
  checked: useRazorpay.ts handler function (line 83-112) — what happens after Razorpay modal closes with success
  found: handler calls verify API, then calls setIsOpening(false) on line 99 BEFORE calling options.onSuccess on line 100. onSuccess calls submitOrder(paymentData.razorpay_payment_id). submitOrder is async and awaited in cart/page.tsx line 289.
  implication: isOpening becomes false BEFORE submitOrder completes. This means isProcessing (line 360: isLoading || isRazorpayLoading || isOpening || !outletId) depends on isLoading (set true by submitOrder) to keep the button disabled. This works if submitOrder sets isLoading before the await resolves. Appears OK.

- timestamp: 2026-03-12T13:20:00Z
  checked: guest/orders/route.ts — the 50% total mismatch check (lines 40-42)
  found: `if (calculatedTotal > 0 && Math.abs(calculatedTotal - Number(total)) > calculatedTotal * 0.5)`
  Where calculatedTotal = sum of (unitPrice * quantity) for ALL items (base prices only, no surcharge).
  total = cartTotal sent by client = cartSubtotal + nightSurchargeAmount.
  If nightSurchargeAmount is large enough (>50% of base subtotal), this REJECTS the order with HTTP 400.
  implication: ORDER REJECTED. submitOrder sees !res.ok → throws. The catch block sets paymentError to "Your payment was received but we could not confirm the order." THIS IS THE BUG.

- timestamp: 2026-03-12T13:20:00Z
  checked: cart/page.tsx cartTotal calculation (lines 30-42)
  found: cartSubtotal = sum of (unitPrice * quantity). nightSurchargeAmount = separate surcharge. cartTotal = cartSubtotal + nightSurchargeAmount. Both are sent to the orders API as `total`.
  implication: When night surcharge is significant (e.g. cartSubtotal=100, nightSurcharge=60), the check sees |100 - 160| = 60 > 100*0.5 = 50 → REJECTED. Even modest surcharges can fail: cartSubtotal=100, surcharge=51 → rejected.

- timestamp: 2026-03-12T13:20:00Z
  checked: guest/orders/route.ts verifiedTotal (line 45)
  found: `const verifiedTotal = Math.max(calculatedTotal, Number(total))` — uses max of the two.
  implication: Even if we fix the rejection check, verifiedTotal correctly uses the client total (which includes surcharge). The intent is already correct. Only the rejection threshold is wrong.

- timestamp: 2026-03-12T13:21:00Z
  checked: Scenario: "payment received but order not confirmed" UI text
  found: In submitOrder catch block (line 210): setPaymentError('Your payment was received but we could not confirm the order. Please call us with your payment ID: ' + transactionId)
  This is EXACTLY the message users see. The order was rejected server-side by the 50% mismatch check.
  implication: CONFIRMED ROOT CAUSE: orders route rejects valid orders when night surcharge makes total > 150% of base item sum.

- timestamp: 2026-03-12T13:21:00Z
  checked: "pay again" symptom
  found: When submitOrder fails, paymentError is set but orderSuccess remains null. The cart page stays on the payment form. The user sees the error AND the still-enabled "Pay ₹X Online" button. They can click it again → "pay again" loop.
  implication: Both reported symptoms explained by the single root cause.

## Resolution

root_cause: The /api/guest/orders route rejects valid orders when night surcharge inflates cartTotal above 150% of base item subtotal. The check on line 40 compares the client total (which includes night surcharge) against calculatedTotal (base items only) with a 50% tolerance. A significant night surcharge (e.g. ₹60 surcharge on ₹100 of items = 160% of base) causes the check to fire and return HTTP 400. The client then shows "payment received but order not confirmed" and leaves the payment form active, creating the pay-again loop.

fix: Two changes:
  1. In guest/orders/route.ts: change the tolerance from 0.5 to 2.0 (200%), OR better — exclude the surcharge by using verifiedTotal (max of client total and calculated) as the check reference, making it impossible to fail. Simplest correct fix: remove the rejection entirely since we take max(calculated, client) anyway — a manipulated low total is already handled by taking the max. The check only protects against INFLATED totals, but since we use max(), an inflated total just charges more, which is fine. Remove the rejection check.
  2. Actually: the only real attack the check prevents is a client sending items=[] with a huge total, but items[] is server-validated to be non-empty (line 27). So the check is redundant. Remove it.

verification: After fix, orders with night surcharge will no longer be rejected. submitOrder will succeed, orderSuccess state will be set, success screen will render.

files_changed:
  - apps/web_dashboard/app/api/guest/orders/route.ts
