'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  ShoppingBag, ChevronLeft, Loader2, CreditCard, UserCheck, AlertCircle,
  Minus, Plus, Trash2
} from 'lucide-react';
import { useRazorpay } from '../hooks/useRazorpay';

export default function GuestCartPage() {
  const router = useRouter();

  const [cart, setCart] = useState<any[]>([]);
  const [outletId, setOutletId] = useState<string>(
    process.env.NEXT_PUBLIC_OUTLET_ID || '11111111-1111-1111-1111-111111111111'
  );
  const [details, setDetails] = useState({ name: '', phone: '', address: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [isRazorpayLoading, setIsRazorpayLoading] = useState(false);
  const [isFetchingGuest, setIsFetchingGuest] = useState(false);
  const [autoFilled, setAutoFilled] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [isNightTime, setIsNightTime] = useState(false);
  const [guestCategories, setGuestCategories] = useState<any[]>([]);

  const { isLoaded: razorpayScriptLoaded, isOpening, openRazorpay } = useRazorpay();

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
    const saved = localStorage.getItem('guest_cart');
    if (saved) {
      try {
        const items = JSON.parse(saved);
        if (Array.isArray(items)) setCart(items);
      } catch (e) {
        console.error('Cart parse error', e);
      }
    }

    const savedOutlet = localStorage.getItem('guest_outlet_id');
    if (savedOutlet) setOutletId(savedOutlet);

    const checkNight = (startHour: number, endHour: number) => {
      const h = new Date().getHours();
      return startHour < endHour
        ? h >= startHour && h < endHour
        : h >= startHour || h < endHour;
    };
    const defaultStart = parseInt(process.env.NEXT_PUBLIC_NIGHT_START_HOUR || '22', 10);
    const defaultEnd = parseInt(process.env.NEXT_PUBLIC_NIGHT_END_HOUR || '6', 10);
    setIsNightTime(checkNight(defaultStart, defaultEnd));

    fetch('/api/guest/categories')
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setGuestCategories(data); })
      .catch(() => {});

    const settingsOutletId = savedOutlet || 'default';
    fetch(`/api/settings/payment?outletId=${settingsOutletId}`)
      .then(res => res.json())
      .then(data => {
        const nightStart = data.night_start_hour ?? defaultStart;
        const nightEnd = data.night_end_hour ?? defaultEnd;
        setIsNightTime(checkNight(nightStart, nightEnd));
      })
      .catch(err => console.error('Failed to fetch payment settings', err));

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

  const sendOrderToWhatsApp = async (orderId: string) => {
    try {
      await fetch('/api/guest/whatsapp-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          customerName: details.name,
          customerPhone: details.phone,
          items: cart.map(i => ({
            name: i.productName || i.name,
            quantity: i.quantity,
            price: i.unitPrice,
          })),
          total: cartTotal,
          notes: details.address || null,
        }),
      });
    } catch (e) {
      console.warn('[cart] WhatsApp notify failed:', e);
      // Non-fatal — order is already saved
    }
  };

  const sendInvoiceEmail = async (orderId: string, transactionId: string) => {
    try {
      await fetch('/api/guest/invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          customerName: details.name,
          customerPhone: details.phone,
          deliveryAddress: details.address || null,
          items: cart.map((i: any) => ({
            productName: i.productName || i.name,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            saleUnit: i.saleUnit || i.variant || 'pack',
          })),
          subtotal: cartSubtotal,
          total: cartTotal,
          paymentMethod: 'Online (Razorpay)',
          transactionId,
        }),
      });
    } catch (e) {
      console.warn('[cart] Invoice email failed:', e);
      // Non-fatal — order is already saved
    }
  };

  // Creates the order server-side via API route (bypasses RLS for unauthenticated guests)
  const submitOrder = async (transactionId: string) => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/guest/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outletId,
          items: cart.map((item: any) => ({
            productId: item.productId,
            productName: item.productName || item.name,
            unitPrice: item.unitPrice,
            quantity: item.quantity,
            // item.saleUnit is explicit ('pack'/'piece'); fall back to deriving from variant key
            saleUnit: item.saleUnit || (String(item.variant || '').startsWith('pack') ? 'pack' : item.variant) || 'pack',
            piecesPerPack: item.piecesPerPack || null,
          })),
          total: cartTotal,
          guestPhone: details.phone,
          guestName: details.name,
          guestAddress: details.address || null,
          paymentMethod: 'razorpay',
          paymentStatus: 'completed',
          transactionId,
          notes: details.address ? `Delivery Address: ${details.address}` : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to place order');

      // Clear cart
      localStorage.removeItem('guest_cart');

      const orderId = data.orderId || `GUEST-${Date.now().toString().slice(-6)}`;

      // Fire-and-forget — neither blocks the redirect
      sendOrderToWhatsApp(orderId);
      sendInvoiceEmail(orderId, transactionId);

      // Redirect to menu
      router.push('/guest/menu');
    } catch (err: any) {
      console.error('Order submission failed', err);
      setPaymentError('Your payment was received but we could not confirm the order. Please call us with your payment ID: ' + transactionId);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setPaymentError(null);

    setIsRazorpayLoading(true);
    openRazorpay({
      amount: cartTotal,
      guestName: details.name,
      guestPhone: details.phone,
      outletId,
      description: `Order for ${details.name}`,
      onSuccess: async (paymentData) => {
        await submitOrder(paymentData.razorpay_payment_id);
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

  const isProcessing = isLoading || isRazorpayLoading || isOpening;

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
                  <UserCheck className="w-3 h-3" /> Auto-filled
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
          <div>
            <label className="text-xs text-slate-500 block mb-1">Delivery Address <span className="text-rose-400">*</span></label>
            <textarea
              rows={3}
              required
              value={details.address}
              onChange={e => setDetails({ ...details, address: e.target.value })}
              className="w-full bg-slate-800 border border-white/10 rounded-lg p-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
              placeholder="House no., Street, Area, Landmark..."
            />
          </div>
        </form>
      </div>

      {/* Payment Error */}
      {paymentError && (
        <div className="flex items-start gap-2 bg-rose-900/20 border border-rose-500/30 rounded-lg p-3 text-rose-400 text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{paymentError}</span>
        </div>
      )}

      {/* Pay Now Button */}
      <button
        type="submit"
        form="order-form"
        disabled={isProcessing || !razorpayScriptLoaded}
        className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-bold py-4 rounded-xl shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 transition-all active:scale-95"
      >
        {isProcessing ? (
          <Loader2 className="w-5 h-5 animate-spin" />
        ) : (
          <CreditCard className="w-5 h-5" />
        )}
        {isRazorpayLoading || isOpening
          ? 'Processing Payment...'
          : isLoading
          ? 'Confirming Order...'
          : `Pay ₹${cartTotal} Online`}
      </button>

      {!razorpayScriptLoaded && (
        <p className="text-center text-xs text-slate-500">Loading payment gateway...</p>
      )}
    </div>
  );
}
