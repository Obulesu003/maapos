'use client';

/**
 * useRazorpay — loads the Razorpay checkout.js script and exposes
 * an `openRazorpay` function that calls our guest API routes then
 * opens the Razorpay modal.
 */

import { useState, useEffect, useCallback } from 'react';

declare global {
  interface Window {
    Razorpay: any;
  }
}

interface RazorpayOptions {
  amount: number;            // INR (not paisa)
  guestName: string;
  guestPhone: string;
  description?: string;
  onSuccess: (data: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => void;
  onFailure: (error: any) => void;
}

export function useRazorpay() {
  const [isLoaded, setIsLoaded] = useState(false);
  const [keyId, setKeyId] = useState<string>('');

  useEffect(() => {
    // Load Razorpay key from public settings API
    fetch('/api/settings/payment?outletId=default')
      .then(r => r.json())
      .then(data => {
        if (data.razorpay_key_id) setKeyId(data.razorpay_key_id);
      })
      .catch(() => {});

    // Load Razorpay checkout.js script
    if (typeof window !== 'undefined' && !window.Razorpay) {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => setIsLoaded(true);
      script.onerror = () => console.error('Failed to load Razorpay script');
      document.body.appendChild(script);
    } else if (typeof window !== 'undefined' && window.Razorpay) {
      setIsLoaded(true);
    }
  }, []);

  const openRazorpay = useCallback(async (options: RazorpayOptions) => {
    if (!isLoaded || !window.Razorpay) {
      options.onFailure(new Error('Razorpay not loaded'));
      return;
    }

    const resolvedKeyId = keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '';
    if (!resolvedKeyId) {
      options.onFailure(new Error('Razorpay key not configured'));
      return;
    }

    try {
      // Step 1: Create order on our server
      const createRes = await fetch('/api/guest/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: options.amount,
          guestName: options.guestName,
          guestPhone: options.guestPhone,
        }),
      });

      if (!createRes.ok) {
        const err = await createRes.json().catch(() => ({}));
        options.onFailure(new Error(err.error || 'Failed to create payment order'));
        return;
      }

      const orderData = await createRes.json();
      const { razorpayOrderId } = orderData;

      // Step 2: Open Razorpay modal
      const rzpOptions = {
        key: resolvedKeyId,
        amount: Math.round(options.amount * 100), // paisa
        currency: 'INR',
        order_id: razorpayOrderId,
        name: 'MaaPOS',
        description: options.description || 'Food Order',
        prefill: {
          name: options.guestName,
          contact: options.guestPhone,
        },
        theme: { color: '#4f46e5' },
        handler: async (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
          // Step 3: Verify signature on our server
          try {
            const verifyRes = await fetch('/api/guest/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            const verifyData = await verifyRes.json();

            if (verifyData.verified) {
              options.onSuccess(response);
            } else {
              options.onFailure(new Error('Payment verification failed'));
            }
          } catch (verifyErr) {
            options.onFailure(verifyErr);
          }
        },
        modal: {
          ondismiss: () => {
            options.onFailure(new Error('Payment cancelled by user'));
          },
        },
      };

      const rzp = new window.Razorpay(rzpOptions);
      rzp.open();
    } catch (err) {
      options.onFailure(err);
    }
  }, [isLoaded, keyId]);

  return { isLoaded, openRazorpay };
}
