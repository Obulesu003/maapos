'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import {
  loadRazorpay,
  createPaymentIntent,
  verifyPayment,
  RazorpayOptions,
  RazorpayResponse,
} from '../../../../lib/payment-gateway';

interface RazorpayCheckoutProps {
  amount: number;
  orderId?: string;
  customerName?: string;
  customerPhone?: string;
  keyId?: string;
  onSuccess: (paymentId: string, transactionId?: string) => void;
  onFailure: (error: any) => void;
  onClose: () => void;
}

declare global {
  interface Window {
    Razorpay: any;
  }
}

type CheckoutState = 'loading' | 'processing' | 'verifying' | 'error';

export default function RazorpayCheckout({
  amount,
  orderId,
  customerName,
  customerPhone,
  keyId,
  onSuccess,
  onFailure,
  onClose,
}: RazorpayCheckoutProps) {
  const [state, setState] = useState<CheckoutState>('loading');
  const [error, setError] = useState('');
  const initRef = useRef(false);

  const initializePayment = useCallback(async () => {
    // Prevent double initialization (React strict mode)
    if (initRef.current) return;
    initRef.current = true;

    try {
      // 1. Load Razorpay SDK
      const isLoaded = await loadRazorpay();
      if (!isLoaded) {
        throw new Error('Razorpay SDK failed to load. Check your internet connection.');
      }

      // 2. Create order via our server API
      setState('processing');
      const paymentIntent = await createPaymentIntent(amount, orderId);

      // 3. Open Razorpay checkout with real order ID
      const razorpayKeyId = keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
      if (!razorpayKeyId) {
        throw new Error('Payment gateway not configured. Contact support.');
      }

      const options: RazorpayOptions = {
        key: razorpayKeyId,
        amount: Math.round(amount * 100), // Amount in paisa
        currency: paymentIntent.currency,
        name: 'Urban Feast',
        description: orderId ? `Order Payment #${orderId.slice(0, 8)}` : 'Order Payment',
        order_id: paymentIntent.razorpayOrderId,
        handler: async function (response: RazorpayResponse) {
          // 4. Verify payment signature server-side
          setState('verifying');
          try {
            const verification = await verifyPayment(
              response.razorpay_payment_id,
              response.razorpay_order_id,
              response.razorpay_signature
            );

            if (verification.success) {
              onSuccess(response.razorpay_payment_id, verification.transactionId);
            } else {
              onFailure({
                description: verification.message || 'Payment verification failed',
                code: 'VERIFICATION_FAILED',
              });
            }
          } catch (verifyErr: any) {
            console.error('[RazorpayCheckout] Verification error:', verifyErr);
            onFailure({
              description: verifyErr.message || 'Payment verification failed',
              code: 'VERIFICATION_ERROR',
            });
          }
        },
        prefill: {
          name: customerName || 'Guest Customer',
          contact: customerPhone || '',
        },
        theme: {
          color: '#6366f1',
        },
        modal: {
          ondismiss: () => {
            onClose();
          },
        },
      };

      const rzp = new window.Razorpay(options);

      rzp.on('payment.failed', function (response: any) {
        onFailure(response.error);
      });

      rzp.open();
      setState('processing');
    } catch (err: any) {
      console.error('[RazorpayCheckout] Initialization error:', err);
      setError(err.message || 'Payment initialization failed');
      setState('error');
    }
  }, [amount, orderId, customerName, customerPhone, keyId, onSuccess, onFailure, onClose]);

  useEffect(() => {
    initializePayment();
  }, [initializePayment]);

  if (state === 'error') {
    return (
      <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60] p-4">
        <div className="bg-slate-900 rounded-2xl p-6 border border-red-500/50 max-w-sm w-full text-center">
          <div className="text-red-400 text-4xl mb-3">!</div>
          <p className="text-red-400 mb-4 text-sm">{error}</p>
          <button
            onClick={onClose}
            className="px-6 py-2 bg-slate-800 rounded-lg text-white hover:bg-slate-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const stateMessages: Record<CheckoutState, { title: string; subtitle: string }> = {
    loading: {
      title: 'Loading Payment Gateway...',
      subtitle: 'Please wait while we set up secure payment',
    },
    processing: {
      title: 'Initializing Secure Payment...',
      subtitle: 'Please do not refresh the page',
    },
    verifying: {
      title: 'Verifying Payment...',
      subtitle: 'Confirming your payment with the gateway',
    },
    error: { title: '', subtitle: '' },
  };

  const msg = stateMessages[state];

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60]">
      <div className="bg-slate-900 p-8 rounded-2xl flex flex-col items-center max-w-sm w-full">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500 mb-4"></div>
        <p className="text-white text-lg text-center">{msg.title}</p>
        <p className="text-slate-400 text-sm mt-2 text-center">{msg.subtitle}</p>
        {state !== 'verifying' && (
          <button
            onClick={onClose}
            className="mt-6 text-slate-500 hover:text-white text-sm transition-colors"
          >
            Cancel Transaction
          </button>
        )}
      </div>
    </div>
  );
}
