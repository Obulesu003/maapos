'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingBag, ChevronLeft, Loader2, CheckCircle } from 'lucide-react';
import { createGuestOrder, getGuestByPhone, GuestProfile } from '../../lib/api';

export default function GuestCartPage() {
    const router = useRouter();
    const [cart, setCart] = useState<any[]>([]);
    const [details, setDetails] = useState({ name: '', phone: '', address: '' });
    const [isLoading, setIsLoading] = useState(false); // submitting
    const [isFetchingGuest, setIsFetchingGuest] = useState(false); // fetching profile
    const [cartTotal, setCartTotal] = useState(0);

    useEffect(() => {
        const saved = localStorage.getItem('guest_cart');
        if (saved) {
            const items = JSON.parse(saved);
            setCart(items);
            const total = items.reduce((sum: number, i: any) => sum + (i.unitPrice * i.quantity), 0);
            setCartTotal(total);
        }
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
                    address: guest.address || prev.address
                }));
            }
        } catch (err) {
            console.error('Auto-fill failed', err);
        } finally {
            setIsFetchingGuest(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (cart.length === 0) return;

        setIsLoading(true);
        try {
            // Create request object matching backend
            const orderRequest: any = {
                outletId: 'default', // TODO: Get from params/env
                staffId: 'guest_user', // Placeholder
                orderType: 'dine_in', // simplified
                items: cart,
                total: cartTotal,
                guestPhone: details.phone
            };

            await createGuestOrder(orderRequest, details);

            // Success
            localStorage.removeItem('guest_cart');
            alert('Order Placed Successfully! Please wait for confirmation.');
            // router.push('/guest/success'); // Future improvement
            router.back();

        } catch (err) {
            console.error('Order failed', err);
            alert('Failed to place order. Please try again.');
        } finally {
            setIsLoading(false);
        }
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
                    <div key={idx} className="bg-slate-900/50 p-3 rounded-xl flex justify-between items-center border border-white/5">
                        <div>
                            <p className="font-medium">{item.productName}</p>
                            <p className="text-xs text-slate-400">Qty: {item.quantity}</p>
                        </div>
                        <p className="font-bold">₹{item.unitPrice * item.quantity}</p>
                    </div>
                ))}
                {/* Total */}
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
                        <label className="text-xs text-slate-500 block mb-1">Address / Table / Notes</label>
                        <textarea
                            required
                            rows={2}
                            value={details.address}
                            onChange={e => setDetails({ ...details, address: e.target.value })}
                            className="w-full bg-slate-800 border border-white/10 rounded-lg p-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
                            placeholder="Delivery Address or Pickup Notes"
                        />
                    </div>
                </form>
            </div>

            {/* Submit Button */}
            <button
                type="submit"
                form="order-form"
                disabled={isLoading}
                className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-bold py-4 rounded-xl shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all active:scale-95"
            >
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle className="w-5 h-5" />}
                {isLoading ? 'Placing Order...' : `Place Order • ₹${cartTotal}`}
            </button>
        </div>
    );
}
