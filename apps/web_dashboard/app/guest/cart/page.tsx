'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  ShoppingBag, ChevronLeft, Loader2, CreditCard, UserCheck, AlertCircle,
  Minus, Plus, Trash2, CheckCircle2, Share2, Download
} from 'lucide-react';
import { useRazorpay } from '../hooks/useRazorpay';

export default function GuestCartPage() {
  const router = useRouter();

  const [cart, setCart] = useState<any[]>([]);
  const [outletId, setOutletId] = useState<string>('');
  const [details, setDetails] = useState({ name: '', phone: '', address: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [isRazorpayLoading, setIsRazorpayLoading] = useState(false);
  const [isFetchingGuest, setIsFetchingGuest] = useState(false);
  const [autoFilled, setAutoFilled] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [isNightTime, setIsNightTime] = useState(false);
  const [guestCategories, setGuestCategories] = useState<any[]>([]);
  const [orderSuccess, setOrderSuccess] = useState<{ orderId: string; transactionId: string; pointsEarned?: number } | null>(null);
  const [isSharingPDF, setIsSharingPDF] = useState(false);

  const { isLoaded: razorpayScriptLoaded, isOpening, openRazorpay } = useRazorpay();

  const cartSubtotal = cart.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const rawNightSurcharge = isNightTime
    ? cart.reduce((sum, item) => {
        // Use flat Rs surcharge per piece (night_surcharge_rs set in inventory)
        const rsPerPiece = item.nightSurcharge || 0;
        if (rsPerPiece > 0) return sum + rsPerPiece * item.quantity;
        // Fallback: category % surcharge
        const cat = guestCategories.find((c: any) => c.id === item.categoryId);
        const pct = cat?.nightSurchargePct || 0;
        return pct > 0 ? sum + (item.unitPrice * item.quantity * pct / 100) : sum;
      }, 0)
    : 0;
  const nightSurchargeAmount = Math.round(rawNightSurcharge * 100) / 100;
  const cartTotal = Math.round((cartSubtotal + nightSurchargeAmount) * 100) / 100;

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

    // Restore guest details saved before the Razorpay redirect
    const savedDetails = localStorage.getItem('guest_payment_details');
    if (savedDetails) {
      try {
        const d = JSON.parse(savedDetails);
        if (d.name || d.phone) setDetails(d);
      } catch { /* ignore */ }
    }

    // Handle return from Razorpay's embedded (redirect) checkout.
    // Callback route verifies the signature and appends payment_done + payment params.
    const urlParams = new URLSearchParams(window.location.search);
    const paymentDone = urlParams.get('payment_done');
    const rzpPaymentId = urlParams.get('razorpay_payment_id');
    if (paymentDone === '1' && rzpPaymentId) {
      // Remove params from URL without triggering a reload
      window.history.replaceState({}, '', window.location.pathname);
      // Defer so state updates from localStorage restore complete first
      setTimeout(() => submitOrder(rzpPaymentId), 50);
    }

    if (urlParams.get('payment_cancelled') === '1') {
      setPaymentError('Payment was cancelled. Your cart is intact — try again when ready.');
      window.history.replaceState({}, '', window.location.pathname);
    }

    if (urlParams.get('payment_failed')) {
      setPaymentError('Payment could not be verified. Please contact us if any amount was charged.');
      window.history.replaceState({}, '', window.location.pathname);
    }

    const savedOutlet = localStorage.getItem('guest_outlet_id');
    if (savedOutlet) {
      setOutletId(savedOutlet);
    } else {
      // Fetch real outlet ID from DB (NEXT_PUBLIC_OUTLET_ID not set)
      fetch('/api/guest/outlet')
        .then(r => r.json())
        .then(d => { if (d.outletId) { setOutletId(d.outletId); localStorage.setItem('guest_outlet_id', d.outletId); } })
        .catch(() => {});
    }

    const checkNight = (startHour: number, endHour: number) => {
      // If both are 0 or equal, night surcharge is not configured — never apply
      if (startHour === endHour) return false;
      const h = new Date().getHours();
      return startHour < endHour
        ? h >= startHour && h < endHour
        : h >= startHour || h < endHour;
    };
    const defaultStart = parseInt(process.env.NEXT_PUBLIC_NIGHT_START_HOUR || '0', 10);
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
        const nightStart = data.night_start_hour || defaultStart;
        const nightEnd = data.night_end_hour || defaultEnd;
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

      // Fire-and-forget email copy (non-fatal)
      sendInvoiceEmail(orderId, transactionId);

      // Show success screen with share option
      setOrderSuccess({ orderId, transactionId, pointsEarned: data.pointsEarned || 0 });
    } catch (err: any) {
      console.error('Order submission failed', err);
      setPaymentError(`Your payment was received but we could not confirm the order. Please call us with your payment ID: ${transactionId} | Error: ${err?.message || 'unknown'}`);
    } finally {
      setIsLoading(false);
    }
  };

  const shareInvoice = async () => {
    if (!orderSuccess) return;
    setIsSharingPDF(true);
    try {
      const rawPhone = process.env.NEXT_PUBLIC_RESTAURANT_WHATSAPP || process.env.NEXT_PUBLIC_RESTAURANT_PHONE || '';
      const phone = rawPhone.replace(/\D/g, '');
      const itemsList = cart
        .map((i: any) => `• ${i.productName || i.name} ×${i.quantity} = ₹${i.unitPrice * i.quantity}`)
        .join('\n');
      const msgText = `Hi! I just placed an order.\nName: ${details.name}\nPhone: ${details.phone}\n\nItems:\n${itemsList}\n\nTotal: ₹${cartTotal}\nTxn ID: ${orderSuccess.transactionId}`;
      const waUrl = phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(msgText)}`
        : `https://wa.me?text=${encodeURIComponent(msgText)}`;

      // Step 1: Open WhatsApp BEFORE the await so mobile browsers treat it
      // as user-initiated (not a blocked popup).
      const waWindow = window.open(waUrl, '_blank');
      if (!waWindow) window.location.href = waUrl;

      // Step 2: Fetch and auto-download the PDF (async, after WhatsApp is already open).
      const res = await fetch('/api/guest/invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: orderSuccess.orderId,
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
          transactionId: orderSuccess.transactionId,
        }),
      });

      if (!res.ok) throw new Error('Invoice generation failed');
      const blob = await res.blob();
      const fileName = `invoice-${orderSuccess.orderId.slice(-8).toUpperCase()}.pdf`;

      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(dlUrl);
    } catch (e) {
      console.error('[cart] Share invoice failed:', e);
    } finally {
      setIsSharingPDF(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setPaymentError(null);

    // Persist details so they survive the Razorpay redirect round-trip
    localStorage.setItem('guest_payment_details', JSON.stringify(details));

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

  if (orderSuccess) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center space-y-6">
        <div className="w-20 h-20 bg-emerald-500/10 rounded-full flex items-center justify-center">
          <CheckCircle2 className="w-10 h-10 text-emerald-400" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-emerald-400">Order Confirmed!</h2>
          <p className="text-slate-400 text-sm">Thank you, {details.name}. Your order is being prepared.</p>
          <p className="text-xs text-slate-500 mt-1">Txn ID: {orderSuccess.transactionId}</p>
        </div>

        {orderSuccess.pointsEarned > 0 && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-5 py-3 text-center">
            <p className="text-amber-400 font-bold text-lg">+{orderSuccess.pointsEarned} Points Earned! 🌟</p>
            <p className="text-slate-400 text-xs mt-0.5">Added to your loyalty account</p>
          </div>
        )}

        <div className="w-full max-w-xs space-y-3">
          <button
            onClick={shareInvoice}
            disabled={isSharingPDF}
            className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-bold py-4 rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95"
          >
            {isSharingPDF ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Share2 className="w-5 h-5" />
            )}
            {isSharingPDF ? 'Downloading Invoice...' : 'Download Invoice & Open WhatsApp'}
          </button>

          <button
            onClick={() => router.push('/guest/menu')}
            className="w-full text-slate-400 hover:text-white py-3 text-sm font-medium transition-colors"
          >
            Back to Menu
          </button>
        </div>
      </div>
    );
  }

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

  const isProcessing = isLoading || isRazorpayLoading || isOpening || !outletId;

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
            <span>+₹{nightSurchargeAmount}</span>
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
