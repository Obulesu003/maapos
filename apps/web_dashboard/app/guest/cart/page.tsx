'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  ShoppingBag, ChevronLeft, Loader2, CreditCard, Banknote, MessageCircle, UserCheck, AlertCircle,
  Minus, Plus, Trash2
} from 'lucide-react';
import { createGuestOrder, getGuestByPhone, CreateGuestOrderRequest, GuestProfile } from '../../lib/api';
import { generateWhatsAppMessage, openWhatsApp, OrderDetails } from '../../lib/whatsapp_utils';
import { useRazorpay } from '../hooks/useRazorpay';

export default function GuestCartPage() {
  const router = useRouter();

  const [cart, setCart] = useState<any[]>([]);
  const [outletId, setOutletId] = useState<string>('default');
  const [details, setDetails] = useState({ name: '', phone: '', address: '' });
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Razorpay'>('Cash');
  const [isLoading, setIsLoading] = useState(false);
  const [isRazorpayLoading, setIsRazorpayLoading] = useState(false);
  const [isFetchingGuest, setIsFetchingGuest] = useState(false);
  const [autoFilled, setAutoFilled] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [notifyContacts, setNotifyContacts] = useState<{ name: string; phone: string }[]>([]);
  const [razorpayEnabled, setRazorpayEnabled] = useState(false);
  const [isNightTime, setIsNightTime] = useState(false);
  const [guestCategories, setGuestCategories] = useState<any[]>([]);

  const { isLoaded: razorpayScriptLoaded, isOpening, openRazorpay } = useRazorpay();

  // Derived total — reactive to cart changes (BUG-8 fix: not state)
  const cartSubtotal = cart.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const nightSurchargeAmount = isNightTime
    ? cart.reduce((sum, item) => {
        const cat = guestCategories.find((c: any) => c.id === item.categoryId);
        const pct = cat?.night_surcharge_pct ? parseFloat(cat.night_surcharge_pct) : 0;
        return pct > 0 ? sum + (item.unitPrice * item.quantity * pct / 100) : sum;
      }, 0)
    : 0;
  const cartTotal = cartSubtotal + nightSurchargeAmount;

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

    // Load outletId from localStorage (BUG-3 fix: not hardcoded)
    const savedOutlet = localStorage.getItem('guest_outlet_id');
    if (savedOutlet) setOutletId(savedOutlet);

    // Night time detection — default to env vars, updated from DB after fetch
    const checkNight = (startHour: number, endHour: number) => {
      const h = new Date().getHours();
      return startHour < endHour
        ? h >= startHour && h < endHour
        : h >= startHour || h < endHour;
    };
    const defaultStart = parseInt(process.env.NEXT_PUBLIC_NIGHT_START_HOUR || '22', 10);
    const defaultEnd = parseInt(process.env.NEXT_PUBLIC_NIGHT_END_HOUR || '6', 10);
    setIsNightTime(checkNight(defaultStart, defaultEnd));

    // Load categories for night surcharge calculation
    fetch('/api/guest/categories')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setGuestCategories(data);
      })
      .catch(() => {}); // silent fail — night surcharge just won't apply

    // Fetch payment settings (includes night hours from DB)
    const settingsOutletId = savedOutlet || 'default';
    fetch(`/api/settings/payment?outletId=${settingsOutletId}`)
      .then(res => res.json())
      .then(data => {
        if (data.razorpay_enabled) setRazorpayEnabled(true);
        // Re-check night time using DB-configured hours
        const nightStart = data.night_start_hour ?? defaultStart;
        const nightEnd = data.night_end_hour ?? defaultEnd;
        setIsNightTime(checkNight(nightStart, nightEnd));
      })
      .catch(err => console.error('Failed to fetch payment settings', err));

    // Fetch notification contacts from DB, env var as fallback
    fetch('/api/settings/notification-contacts')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data.contacts) && data.contacts.length > 0) {
          setNotifyContacts(data.contacts);
        } else {
          const envNumber = process.env.NEXT_PUBLIC_RESTAURANT_WHATSAPP;
          if (envNumber) setNotifyContacts([{ name: 'Restaurant', phone: envNumber }]);
        }
      })
      .catch(() => {
        const envNumber = process.env.NEXT_PUBLIC_RESTAURANT_WHATSAPP;
        if (envNumber) setNotifyContacts([{ name: 'Restaurant', phone: envNumber }]);
      });
  }, []);

  const updateCart = (newCart: any[]) => {
    setCart(newCart);
    localStorage.setItem('guest_cart', JSON.stringify(newCart));
  };

  const handleUpdateQuantity = (index: number, delta: number) => {
    const current = [...cart];
    const newQty = current[index].quantity + delta;
    if (newQty <= 0) {
      current.splice(index, 1);
    } else {
      current[index] = { ...current[index], quantity: newQty };
    }
    updateCart(current);
    if (current.length === 0) router.back();
  };

  const handleRemove = (index: number) => {
    const updated = cart.filter((_, i) => i !== index);
    updateCart(updated);
    if (updated.length === 0) router.back();
  };

  const handlePhoneBlur = async () => {
    if (details.phone.replace(/\D/g, '').length < 10) return;
    setIsFetchingGuest(true);
    setAutoFilled(false);
    try {
      const res = await fetch(`/api/guest/customer-lookup?phone=${encodeURIComponent(details.phone)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.name) {
          setDetails(prev => ({ ...prev, name: data.name }));
          setAutoFilled(true);
        }
      }
    } catch (err) {
      console.error('Auto-fill failed', err);
    } finally {
      setIsFetchingGuest(false);
    }
  };

  const notifyAllContacts = (orderDetails: OrderDetails) => {
    notifyContacts.forEach((contact, idx) => {
      setTimeout(() => {
        try {
          const msg = generateWhatsAppMessage(orderDetails);
          openWhatsApp(contact.phone, msg);
        } catch (e) {
          console.warn(`WhatsApp notify failed for ${contact.name}`, e);
        }
      }, idx * 800);
    });
  };

  const submitOrder = async (paymentStatus: 'pending' | 'completed', transactionId: string | undefined) => {
    setIsLoading(true);
    try {
      const mappedItems = cart.map((item: any) => ({
        productId: item.productId,
        productName: item.productName || item.name,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        saleUnit: item.variant || 'pack',
      }));

      const orderRequest: CreateGuestOrderRequest = {
        outletId: outletId,
        staffId: null,
        orderType: 'dine_in',
        items: mappedItems,
        total: cartTotal,
        guestPhone: details.phone,
        paymentStatus,
        paymentMethod: paymentMethod.toLowerCase(),
        transactionId,
        notes: details.address ? `Table/Notes: ${details.address}` : undefined,
      };

      const profile: GuestProfile = {
        phone: details.phone,
        name: details.name,
        address: details.address,
      };

      await createGuestOrder(orderRequest, profile);
      localStorage.removeItem('guest_cart');

      // Notify all contacts via WhatsApp with 800ms stagger
      if (notifyContacts.length > 0) {
        const orderDetails: OrderDetails = {
          orderId: `GUEST-${Date.now().toString().slice(-6)}`,
          items: cart.map(i => ({ name: i.productName || i.name, quantity: i.quantity, price: i.unitPrice })),
          total: cartTotal,
          customer: details,
          paymentMethod: paymentMethod === 'Cash' ? 'Cash' : 'Online (Razorpay)',
        };
        notifyAllContacts(orderDetails);
      }

      router.back();
    } catch (err) {
      console.error('Order failed', err);
      setPaymentError('Failed to place order. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setPaymentError(null);

    if (paymentMethod === 'Razorpay') {
      // BUG-7 fix: delegate to Razorpay flow — do NOT navigate away, do NOT create order here
      setIsRazorpayLoading(true);
      openRazorpay({
        amount: cartTotal,
        guestName: details.name,
        guestPhone: details.phone,
        outletId: outletId,
        description: `Order for ${details.name}`,
        onSuccess: async (paymentData) => {
          // BUG-5 fix: paymentStatus='completed' ONLY after verified payment
          await submitOrder('completed', paymentData.razorpay_payment_id);
          setIsRazorpayLoading(false);
        },
        onFailure: (err) => {
          const msg = err instanceof Error ? err.message : 'Payment failed';
          if (msg !== 'Payment cancelled') {
            setPaymentError(msg);
          }
          setIsRazorpayLoading(false);
        },
      });
      return;
    }

    // Cash payment — create order immediately with paymentStatus='pending'
    await submitOrder('pending', undefined);
  };

  const handleSendToWhatsApp = () => {
    if (notifyContacts.length === 0) return;
    const orderDetails: OrderDetails = {
      orderId: `GUEST-${Date.now().toString().slice(-6)}`,
      items: cart.map(i => ({ name: i.productName || i.name, quantity: i.quantity, price: i.unitPrice })),
      total: cartTotal,
      customer: details,
      paymentMethod: paymentMethod === 'Cash' ? 'Cash' : 'Online (Razorpay)',
    };
    notifyAllContacts(orderDetails);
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

      {/* Cart Items */}
      <div className="space-y-3">
        {cart.map((item, idx) => (
          <div key={idx} className="bg-slate-900/50 p-3 rounded-xl border border-white/5">
            <div className="flex justify-between items-start gap-2">
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{item.productName || item.name}</p>
                <p className="text-xs text-slate-400 mt-0.5">₹{item.unitPrice} each</p>
              </div>
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                className="p-1.5 text-rose-400 hover:bg-rose-400/10 rounded-lg shrink-0"
                aria-label="Remove item"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-between mt-2">
              <div className="flex items-center gap-2 bg-slate-800 rounded-lg p-1">
                <button
                  type="button"
                  onClick={() => handleUpdateQuantity(idx, -1)}
                  className="p-1 hover:bg-white/10 rounded text-slate-300"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="text-sm font-bold w-8 text-center">{item.quantity}</span>
                <button
                  type="button"
                  onClick={() => handleUpdateQuantity(idx, 1)}
                  className="p-1 hover:bg-white/10 rounded text-slate-300"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <p className="font-bold">₹{item.unitPrice * item.quantity}</p>
            </div>
          </div>
        ))}
        {nightSurchargeAmount > 0 && (
          <div className="flex justify-between items-center px-2 text-sm text-amber-400">
            <span>Night Surcharge</span>
            <span>+₹{Math.round(nightSurchargeAmount)}</span>
          </div>
        )}
        <div className="flex justify-between items-center pt-2 px-2">
          <span className="text-slate-400">Total</span>
          <span className="text-xl font-bold text-emerald-400">₹{cartTotal}</span>
        </div>
      </div>

      {/* Guest Details Form */}
      <div className="bg-slate-900/50 p-4 rounded-xl border border-white/5 space-y-4">
        <h3 className="font-bold text-sm text-slate-400 uppercase tracking-wider mb-2">Your Details</h3>
        <form id="order-form" onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-xs text-slate-500 block mb-1">Mobile Number</label>
            <div className="relative">
              <input
                type="tel"
                required
                value={details.phone}
                onChange={e => { setDetails({ ...details, phone: e.target.value }); setAutoFilled(false); }}
                onBlur={handlePhoneBlur}
                className="w-full bg-slate-800 border border-white/10 rounded-lg p-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder="Enter 10 digit mobile number"
              />
              {isFetchingGuest && <Loader2 className="absolute right-3 top-3.5 w-4 h-4 animate-spin text-indigo-400" />}
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">
              Full Name
              {autoFilled && (
                <span className="ml-2 text-emerald-400 inline-flex items-center gap-1">
                  <UserCheck className="w-3 h-3" /> Auto-filled from your account
                </span>
              )}
            </label>
            <input
              type="text"
              required
              value={details.name}
              onChange={e => { setDetails({ ...details, name: e.target.value }); setAutoFilled(false); }}
              className={`w-full bg-slate-800 border rounded-lg p-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-colors ${
                autoFilled ? 'border-emerald-500/50' : 'border-white/10'
              }`}
              placeholder="Your Name"
            />
          </div>
          {/* BUG-9 fix: address field is optional — no required attribute */}
          <div>
            <label className="text-xs text-slate-500 block mb-1">Table Number / Notes (Optional)</label>
            <textarea
              rows={2}
              value={details.address}
              onChange={e => setDetails({ ...details, address: e.target.value })}
              className="w-full bg-slate-800 border border-white/10 rounded-lg p-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
              placeholder="Table Number / Notes (Optional)"
            />
          </div>
        </form>
      </div>

      {/* Payment Method Selection */}
      <div className="bg-slate-900/50 p-4 rounded-xl border border-white/5 space-y-3">
        <h3 className="font-bold text-sm text-slate-400 uppercase tracking-wider">Payment Method</h3>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => { setPaymentMethod('Cash'); setPaymentError(null); }}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg border font-medium text-sm transition-all ${
              paymentMethod === 'Cash'
                ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
                : 'bg-slate-800 border-white/10 text-slate-400 hover:border-white/20'
            }`}
          >
            <Banknote className="w-4 h-4" />
            Cash
          </button>
          {/* Show Razorpay option only if enabled or script already loaded */}
          {(razorpayEnabled || razorpayScriptLoaded) && (
            <button
              type="button"
              onClick={() => { setPaymentMethod('Razorpay'); setPaymentError(null); }}
              className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg border font-medium text-sm transition-all ${
                paymentMethod === 'Razorpay'
                  ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-300'
                  : 'bg-slate-800 border-white/10 text-slate-400 hover:border-white/20'
              }`}
            >
              <CreditCard className="w-4 h-4" />
              Pay Online (Razorpay)
            </button>
          )}
        </div>
        {paymentMethod === 'Razorpay' && (
          <p className="text-sm text-indigo-300 pt-1">
            You'll complete payment via secure Razorpay checkout.
          </p>
        )}
      </div>

      {/* Payment Error */}
      {paymentError && (
        <div className="flex items-start gap-2 bg-rose-900/20 border border-rose-500/30 rounded-lg p-3 text-rose-400 text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{paymentError}</span>
        </div>
      )}

      {/* WhatsApp button — only shown if at least one notification contact is configured */}
      {notifyContacts.length > 0 && (
        <button
          type="button"
          onClick={handleSendToWhatsApp}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-green-700/20 border border-green-500/30 text-green-400 font-medium text-sm hover:bg-green-700/30 transition-all"
        >
          <MessageCircle className="w-4 h-4" />
          Send Order via WhatsApp
        </button>
      )}

      {/* Submit Button */}
      <button
        type="submit"
        form="order-form"
        disabled={isLoading || isRazorpayLoading || isOpening}
        className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-bold py-4 rounded-xl shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 transition-all active:scale-95"
      >
        {(isLoading || isRazorpayLoading || isOpening) ? (
          <Loader2 className="w-5 h-5 animate-spin" />
        ) : paymentMethod === 'Razorpay' ? (
          <CreditCard className="w-5 h-5" />
        ) : (
          <Banknote className="w-5 h-5" />
        )}
        {isRazorpayLoading || isOpening
          ? 'Processing Payment...'
          : isLoading
          ? 'Placing Order...'
          : paymentMethod === 'Razorpay'
          ? `Pay ₹${cartTotal} via Razorpay`
          : `Place Order — ₹${cartTotal}`}
      </button>
    </div>
  );
}
