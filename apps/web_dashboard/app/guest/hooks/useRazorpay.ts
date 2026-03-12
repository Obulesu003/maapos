'use client';

import { useState, useCallback } from 'react';

interface OpenRazorpayOptions {
  amount: number;         // INR (not paisa)
  guestName: string;
  guestPhone: string;
  outletId: string;
  description?: string;
  onSuccess: (data: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => void;
  onFailure: (error: any) => void;
}

/**
 * Uses Razorpay's embedded (redirect) checkout instead of the JS modal.
 * The payment page is fully hosted on Razorpay's servers, so it works in
 * every browser including WebViews, Samsung Internet, UC Browser, etc.
 *
 * Flow:
 *  1. Create a Razorpay order via our server route.
 *  2. POST a hidden HTML form to https://api.razorpay.com/v1/checkout/embedded
 *     → Browser navigates to Razorpay's hosted checkout page.
 *  3. After payment, Razorpay POSTs result to /api/guest/payments/callback.
 *  4. Callback verifies signature and redirects to /guest/cart?payment_done=1&...
 *  5. Cart page detects those params and calls submitOrder().
 *
 * Note: onSuccess is NOT called here because the page navigates away.
 * It is the cart page's responsibility to detect the redirect params.
 */
export function useRazorpay() {
  const [isOpening, setIsOpening] = useState(false);

  const openRazorpay = useCallback(async (options: OpenRazorpayOptions) => {
    setIsOpening(true);

    try {
      // Step 1: Create Razorpay order server-side
      const createRes = await fetch('/api/guest/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: options.amount,
          guestPhone: options.guestPhone,
          guestName: options.guestName,
          outletId: options.outletId,
        }),
      });

      if (!createRes.ok) {
        const err = await createRes.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to initiate payment. Please try again.');
      }

      const { razorpayOrderId, keyId } = await createRes.json();

      // Step 2: Build and submit a hidden form to Razorpay's embedded checkout.
      // This is a full-page redirect — onSuccess is never called directly.
      const callbackBase = `${window.location.origin}/api/guest/payments/callback`;
      const cancelUrl   = `${window.location.origin}/guest/cart?payment_cancelled=1`;

      const form = document.createElement('form');
      form.method = 'POST';
      form.action = 'https://api.razorpay.com/v1/checkout/embedded';

      const fields: Record<string, string> = {
        key_id:             keyId,
        order_id:           razorpayOrderId,
        name:               'MaaPOS',
        description:        options.description || 'Guest Order Payment',
        'prefill[name]':    options.guestName,
        'prefill[contact]': options.guestPhone,
        callback_url:       callbackBase,
        cancel_url:         cancelUrl,
      };

      for (const [name, value] of Object.entries(fields)) {
        const input = document.createElement('input');
        input.type  = 'hidden';
        input.name  = name;
        input.value = value;
        form.appendChild(input);
      }

      document.body.appendChild(form);
      form.submit(); // navigates away — setIsOpening(false) never needed

    } catch (err) {
      setIsOpening(false);
      options.onFailure(err);
    }
  }, []);

  // isLoaded is always true — no external script dependency anymore
  return { isLoaded: true, isOpening, openRazorpay };
}
