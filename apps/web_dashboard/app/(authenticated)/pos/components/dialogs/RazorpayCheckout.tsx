'use client';

import { useEffect, useState, useCallback } from 'react';
import { loadRazorpay, createPaymentIntent, RazorpayOptions } from '../../../../lib/payment-gateway';

interface RazorpayCheckoutProps {
  amount: number;
  onSuccess: (paymentId: string) => void;
  onFailure: (error: any) => void;
  onClose: () => void;
}

declare global {
  interface Window {
    Razorpay: any;
  }
}

export default function RazorpayCheckout({ amount, onSuccess, onFailure, onClose }: RazorpayCheckoutProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const initializePayment = useCallback(async () => {
    try {
      const isLoaded = await loadRazorpay();
      if (!isLoaded) {
        throw new Error('Razorpay SDK failed to load');
      }

      const order = await createPaymentIntent(amount);

      const options: RazorpayOptions = {
        key: 'rzp_test_placeholder', // Replace with environment variable
        amount: order.amount * 100, // Amount in paise
        currency: order.currency,
        name: 'Urban Feast',
        description: 'Order Payment',
        order_id: order.id,
        handler: function (response: any) {
          onSuccess(response.razorpay_payment_id);
        },
        prefill: {
          name: 'Guest Customer',
          contact: '9999999999',
        },
        theme: {
          color: '#6366f1',
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (response: any) {
        onFailure(response.error);
      });

      rzp.open();
      setLoading(false);
    } catch (err: any) {
      setError(err.message || 'Payment initialization failed');
      setLoading(false);
    }
  }, [amount, onSuccess, onFailure]);

  useEffect(() => {
    initializePayment();
  }, [initializePayment]);

  if (error) {
    return (
      <div className="text-center p-6 bg-slate-900 rounded-xl border border-red-500/50">
        <p className="text-red-400 mb-4">{error}</p>
        <button onClick={onClose} className="px-4 py-2 bg-slate-800 rounded-lg text-white">
          Close
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60]">
      <div className="bg-slate-900 p-8 rounded-2xl flex flex-col items-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500 mb-4"></div>
        <p className="text-white text-lg">Initializing Secure Payment...</p>
        <p className="text-slate-400 text-sm mt-2">Please do not refresh the page</p>
        <button onClick={onClose} className="mt-6 text-slate-500 hover:text-white text-sm">
          Cancel Transaction
        </button>
      </div>
    </div>
  );
}
