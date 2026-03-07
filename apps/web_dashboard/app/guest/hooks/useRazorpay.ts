'use client';

import { useEffect, useRef, useState, useCallback } from 'react';

declare global {
  interface Window {
    Razorpay: any;
  }
}

interface OpenRazorpayOptions {
  amount: number;         // INR (not paisa)
  guestName: string;
  guestPhone: string;
  outletId: string;
  description?: string;
  onSuccess: (data: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => void;
  onFailure: (error: any) => void;
}

export function useRazorpay() {
  const [isLoaded, setIsLoaded] = useState(false);
  const [isOpening, setIsOpening] = useState(false);
  const scriptRef = useRef<HTMLScriptElement | null>(null);

  useEffect(() => {
    // Avoid loading script multiple times
    if (typeof window !== 'undefined' && window.Razorpay) {
      setIsLoaded(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => setIsLoaded(true);
    script.onerror = () => console.error('[useRazorpay] Failed to load Razorpay script');
    document.body.appendChild(script);
    scriptRef.current = script;

    return () => {
      // Intentionally NOT removing the script on cleanup — Razorpay SDK must persist
    };
  }, []);

  const openRazorpay = useCallback(async (options: OpenRazorpayOptions) => {
    if (!isLoaded || !window.Razorpay) {
      options.onFailure(new Error('Razorpay is not loaded yet. Please try again.'));
      return;
    }

    setIsOpening(true);

    try {
      // Step 1: Create Razorpay order on server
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

      // Step 2: Open Razorpay modal
      const rzp = new window.Razorpay({
        key: keyId,
        amount: Math.round(options.amount * 100), // paisa
        currency: 'INR',
        order_id: razorpayOrderId,
        name: 'MaaPOS',
        description: options.description || 'Guest Order Payment',
        prefill: {
          name: options.guestName,
          contact: options.guestPhone,
        },
        theme: { color: '#6366f1' },
        handler: async (response: any) => {
          // Step 3: Verify signature server-side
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
              setIsOpening(false);
              options.onSuccess({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
              });
            } else {
              setIsOpening(false);
              options.onFailure(new Error('Payment verification failed. Please contact support.'));
            }
          } catch (verifyErr) {
            setIsOpening(false);
            options.onFailure(verifyErr);
          }
        },
        modal: {
          ondismiss: () => {
            setIsOpening(false);
            options.onFailure(new Error('Payment cancelled'));
          },
        },
      });

      rzp.on('payment.failed', (response: any) => {
        setIsOpening(false);
        options.onFailure(new Error(response.error?.description || 'Payment failed'));
      });

      rzp.open();
    } catch (err) {
      setIsOpening(false);
      options.onFailure(err);
    }
  }, [isLoaded]);

  return { isLoaded, isOpening, openRazorpay };
}
