'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  ShoppingBag, ChevronLeft, Loader2, CheckCircle,
  CreditCard, Banknote, AlertCircle
} from 'lucide-react';
import { createGuestOrder, getGuestByPhone, GuestProfile, CreateGuestOrderRequest } from '../../lib/api';
import { useRazorpay } from '../hooks/useRazorpay';
import { generateWhatsAppMessage, openWhatsApp } from '../../lib/whatsapp_utils';

export default function GuestCartPage() {
  const router = useRouter();
  const { isLoaded: razorpayLoaded, openRazorpay } = useRazorpay();

  const [cart, setCart] = useState<any[]>([]);
  const [details, setDetails] = useState({ name: '', phone: '', address: '' });
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Razorpay'>('Cash');
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingGuest, setIsFetchingGuest] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [razorpayEnabled, setRazorpayEnabled] = useState(false);
  const [outletId, setOutletId] = useState<string | null>(null);
  const [notifyContacts, setNotifyContacts] = useState<{ name: string; phone: string }[]>([]);

  // Derived total — reactive to cart changes
  const cartTotal = cart.reduce((sum, i) => sum + (i.unitPrice * i.quantity), 0);

  useEffect(() => {
    // Load cart from localStorage
    const saved = localStorage.getItem('guest_cart');
    if (saved) {
      try {
        const items = JSON.parse(saved);
        if (Array.isArray(items)) setCart(items);
      } catch (e) {
        console.error('Cart parse error', e);
      }
    }

    // Fetch payment settings — also retrieves the real outlet UUID from the server
    fetch('/api/settings/payment')
      .then(r => r.json())
      .then(data => {
        setRazorpayEnabled(!!(data.razorpay_enabled && data.razorpay_key_id));
        if (data.outlet_id) setOutletId(data.outlet_id);
      })
      .catch(() => {});

    // Fetch notification contacts list
    fetch('/api/settings/notification-contacts')
      .then(r => r.json())
      .then(data => {
        if (data.contacts && data.contacts.length > 0) {
          setNotifyContacts(data.contacts);
        } else {
          // Fallback: use single env-var number if no contacts configured
          const envPhone = process.env.NEXT_PUBLIC_RESTAURANT_WHATSAPP || '';
          if (envPhone) {
            setNotifyContacts([{ name: 'Restaurant', phone: envPhone }]);
          }
        }
      })
      .catch(() => {
        // Fallback on network error
        const envPhone = process.env.NEXT_PUBLIC_RESTAURANT_WHATSAPP || '';
        if (envPhone) {
          setNotifyContacts([{ name: 'Restaurant', phone: envPhone }]);
        }
      });
  }, []);

  const handlePhoneBlur = async () => {
    if (details.phone.length < 10) return;
    setIsFetchingGuest(true);
    try {
      const guest = await getGuestByPhone(details.phone);
      if (guest) {
        setDetails(prev => ({
          ...prev,
          name: guest.name || prev.name,
          address: guest.address || prev.address,
        }));
      }
    } catch (err) {
      console.error('Auto-fill failed', err);
    } finally {
      setIsFetchingGuest(false);
    }
  };

  const submitOrder = async (paymentStatus: 'pending' | 'completed', razorpayPaymentId?: string) => {
    if (!outletId) {
      throw new Error('Outlet configuration not loaded. Please refresh and try again.');
    }

    const mappedItems = cart.map((item: any) => ({
      productId: item.productId,
      productName: item.productName || item.name,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      saleUnit: item.variant || 'pack',
    }));

    const notesValue = [
      razorpayPaymentId ? `UTR: ${razorpayPaymentId}` : null,
      details.address ? `Table/Address: ${details.address}` : null,
    ].filter(Boolean).join(' | ') || undefined;

    const orderRequest: CreateGuestOrderRequest = {
      outletId,                   // real UUID from settings API
      staffId: null,              // no staff for guest orders (nullable FK)
      orderType: 'takeaway',
      items: mappedItems,
      total: cartTotal,
      guestPhone: details.phone,
      paymentStatus,
      paymentMethod: paymentMethod === 'Razorpay' ? 'online' : 'cash',
      transactionId: razorpayPaymentId,
      notes: notesValue,
    };

    const profile: GuestProfile = {
      phone: details.phone,
      name: details.name,
      address: details.address,
    };

    await createGuestOrder(orderRequest, profile);
    localStorage.removeItem('guest_cart');
  };

  const notifyAllContacts = (paymentLabel: string, razorpayPaymentId?: string) => {
    if (notifyContacts.length === 0) return;
    try {
      const orderDetails = {
        orderId: `GUEST-${Date.now().toString().slice(-6)}`,
        items: cart.map(i => ({ name: i.productName, quantity: i.quantity, price: i.unitPrice })),
        total: cartTotal,
        customer: details,
        paymentMethod: paymentLabel as 'Cash' | 'Online (Paytm)',
      };
      const msg = generateWhatsAppMessage(orderDetails);
      // Open WhatsApp for each contact with 800ms stagger to avoid popup blocking
      notifyContacts.forEach((contact, index) => {
        setTimeout(() => {
          openWhatsApp(contact.phone, msg);
        }, index * 800);
      });
    } catch (e) {
      console.warn('WhatsApp notify failed', e);
    }
  };

  const handleCashSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setIsLoading(true);
    setError(null);
    try {
      await submitOrder('pending');
      notifyAllContacts('Cash');
      alert('Order Placed Successfully!');
      router.back();
    } catch (err) {
      console.error('Order failed', err);
      setError('Failed to place order. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRazorpaySubmit = () => {
    if (!details.name || !details.phone) {
      setError('Please enter your Name and Phone number first.');
      return;
    }
    if (cart.length === 0) return;

    setIsLoading(true);
    setError(null);

    openRazorpay({
      amount: cartTotal,
      guestName: details.name,
      guestPhone: details.phone,
      description: `Food Order — ₹${cartTotal}`,
      onSuccess: async (paymentData) => {
        try {
          await submitOrder('completed', paymentData.razorpay_payment_id);
          notifyAllContacts('Online (Paytm)', paymentData.razorpay_payment_id);
          alert('Payment successful! Order placed.');
          router.back();
        } catch (err) {
          console.error('Order submission failed after payment:', err);
          setError('Payment received but order submission failed. Please contact support with payment ID: ' + paymentData.razorpay_payment_id);
        } finally {
          setIsLoading(false);
        }
      },
      onFailure: (err) => {
        const msg = err?.message || '';
        if (msg === 'Payment cancelled by user') {
          setError(null); // silent cancel
        } else {
          setError('Payment failed: ' + msg);
        }
        setIsLoading(false);
      },
    });
  };

  if (cart.length === 0) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center space-y-4">
        <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center">
          <ShoppingBag className="w-8 h-8 text-slate-500" />
        </div>
        <h2 className="text-xl font-bold">Your cart is empty</h2>
        <button onClick={() => router.back()} className="text-indigo-400 font-medium hover:underline">
          Go back to menu
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 pb-24 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-2">
        <button onClick={() => router.back()} className="p-2 hover:bg-white/10 rounded-lg">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-bold">Review Order</h1>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-start gap-2 bg-rose-900/30 border border-rose-500/30 rounded-xl p-3 text-sm text-rose-300">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Cart Items */}
      <div className="space-y-3">
        {cart.map((item, idx) => (
          <div key={idx} className="bg-slate-900/50 p-3 rounded-xl flex justify-between items-center border border-white/5">
            <div>
              <p className="font-medium">{item.productName}</p>
              <p className="text-xs text-slate-400">Qty: {item.quantity}</p>
            </div>
            <p className="font-bold">₹{item.unitPrice * item.quantity}</p>
          </div>
        ))}
        <div className="flex justify-between items-center pt-2 px-2">
          <span className="text-slate-400">Total</span>
          <span className="text-xl font-bold text-emerald-400">₹{cartTotal}</span>
        </div>
      </div>

      {/* Guest Details Form */}
      <div className="bg-slate-900/50 p-4 rounded-xl border border-white/5 space-y-4">
        <h3 className="font-bold text-sm text-slate-400 uppercase tracking-wider mb-2">Your Details</h3>
        <form id="order-form" onSubmit={handleCashSubmit} className="space-y-3">
          <div>
            <label className="text-xs text-slate-500 block mb-1">Mobile Number</label>
            <div className="relative">
              <input
                type="tel"
                required
                value={details.phone}
                onChange={e => setDetails({ ...details, phone: e.target.value })}
                onBlur={handlePhoneBlur}
                className="w-full bg-slate-800 border border-white/10 rounded-lg p-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder="Enter 10 digit number"
              />
              {isFetchingGuest && <Loader2 className="absolute right-3 top-3 w-4 h-4 animate-spin text-indigo-400" />}
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">Full Name</label>
            <input
              type="text"
              required
              value={details.name}
              onChange={e => setDetails({ ...details, name: e.target.value })}
              className="w-full bg-slate-800 border border-white/10 rounded-lg p-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              placeholder="Your Name"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">Table Number / Address / Notes</label>
            <textarea
              rows={2}
              value={details.address}
              onChange={e => setDetails({ ...details, address: e.target.value })}
              className="w-full bg-slate-800 border border-white/10 rounded-lg p-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
              placeholder="e.g. Table 5, or delivery address (optional)"
            />
          </div>
        </form>
      </div>

      {/* Payment Method */}
      <div className="bg-slate-900/50 p-4 rounded-xl border border-white/5 space-y-4">
        <h3 className="font-bold text-sm text-slate-400 uppercase tracking-wider mb-2">Payment Method</h3>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setPaymentMethod('Cash')}
            className={`flex-1 p-3 rounded-lg border flex items-center justify-center gap-2 transition-colors ${
              paymentMethod === 'Cash'
                ? 'bg-emerald-600/20 border-emerald-500 text-emerald-400'
                : 'bg-slate-800 border-white/5 text-slate-400 hover:bg-slate-700'
            }`}
          >
            <Banknote className="w-5 h-5" />
            <span>Cash</span>
          </button>
          {razorpayEnabled && (
            <button
              type="button"
              onClick={() => setPaymentMethod('Razorpay')}
              className={`flex-1 p-3 rounded-lg border flex items-center justify-center gap-2 transition-colors ${
                paymentMethod === 'Razorpay'
                  ? 'bg-indigo-600/20 border-indigo-500 text-indigo-400'
                  : 'bg-slate-800 border-white/5 text-slate-400 hover:bg-slate-700'
              }`}
            >
              <CreditCard className="w-5 h-5" />
              <span>Pay Online</span>
            </button>
          )}
        </div>

        {paymentMethod === 'Razorpay' && razorpayEnabled && (
          <div className="bg-indigo-900/20 p-3 rounded-lg border border-indigo-500/30 text-sm text-indigo-300">
            Pay securely via UPI, Cards, or Net Banking using Razorpay.
          </div>
        )}
      </div>

      {/* Submit / Pay Button */}
      {paymentMethod === 'Cash' ? (
        <button
          type="submit"
          form="order-form"
          disabled={isLoading}
          className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-bold py-4 rounded-xl shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all active:scale-95"
        >
          {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle className="w-5 h-5" />}
          {isLoading ? 'Placing Order...' : `Place Order • ₹${cartTotal}`}
        </button>
      ) : (
        <button
          type="button"
          onClick={handleRazorpaySubmit}
          disabled={isLoading || !razorpayLoaded}
          className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-bold py-4 rounded-xl shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 transition-all active:scale-95"
        >
          {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <CreditCard className="w-5 h-5" />}
          {isLoading ? 'Processing...' : !razorpayLoaded ? 'Loading...' : `Pay ₹${cartTotal} via Razorpay`}
        </button>
      )}
    </div>
  );
}
