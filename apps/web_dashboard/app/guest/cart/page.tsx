'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingBag, ChevronLeft, Loader2, CheckCircle, CreditCard, Banknote, MessageCircle } from 'lucide-react';
import { createGuestOrder, getGuestByPhone, GuestProfile, CreateGuestOrderRequest, CartItem } from '../../lib/api';
import { generateWhatsAppMessage, openWhatsApp, OrderDetails } from '../../lib/whatsapp_utils';

export default function GuestCartPage() {
    const router = useRouter();
    const [cart, setCart] = useState<any[]>([]);
    const [details, setDetails] = useState({ name: '', phone: '', address: '' });
    const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Online'>('Cash');
    const [transactionId, setTransactionId] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isFetchingGuest, setIsFetchingGuest] = useState(false);
    const [cartTotal, setCartTotal] = useState(0);

    const [restaurantUpi, setRestaurantUpi] = useState('');
    const [upiMerchantName, setUpiMerchantName] = useState('MaaPOS');
    const RESTAURANT_WHATSAPP = '919876543210'; // Replace with actual owner number

    useEffect(() => {
        const saved = localStorage.getItem('guest_cart');
        if (saved) {
            const items = JSON.parse(saved);
            setCart(items);
            const total = items.reduce((sum: number, i: any) => sum + (i.unitPrice * i.quantity), 0);
            setCartTotal(total);
        }

        // Fetch payment settings from public API
        fetch('/api/settings/payment?outletId=default-outlet-id')
            .then(res => res.json())
            .then(data => {
                if (data.upi_address) setRestaurantUpi(data.upi_address);
                if (data.upi_merchant_name) setUpiMerchantName(data.upi_merchant_name);
            })
            .catch(err => console.error('Failed to fetch payment settings', err));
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

    const handleSendToWhatsApp = () => {
        if (!details.name || !details.phone) {
            alert('Please enter Name and Phone first');
            return;
        }

        const orderDetails: OrderDetails = {
            orderId: 'DRAFT-' + Date.now().toString().slice(-4),
            items: cart.map(i => ({ name: i.productName, quantity: i.quantity, price: i.unitPrice })),
            total: cartTotal,
            customer: details,
            paymentMethod: paymentMethod === 'Online' ? 'Online (Paytm)' : 'Cash'
        };

        const msg = generateWhatsAppMessage(orderDetails);
        // Send to RESTAURANT number
        openWhatsApp(RESTAURANT_WHATSAPP, msg);
    };

    const handlePayOnline = () => {
        // Generate UPI Intent Link
        // Format: upi://pay?pa=ADDRESS&pn=NAME&am=AMOUNT&cu=INR
        const upiLink = `upi://pay?pa=${restaurantUpi}&pn=${encodeURIComponent(upiMerchantName)}&am=${cartTotal}&cu=INR`;

        // In a real mobile app, this opens the UPI app picker.
        // In a web browser, it tries to open installed apps.
        window.location.href = upiLink;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (cart.length === 0) return;

        setIsLoading(true);

        // Validation
        if (paymentMethod === 'Online') {
            if (!transactionId || transactionId.length < 4) {
                alert('Please enter a valid Transaction ID / UTR number.');
                setIsLoading(false);
                return;
            }
        }

        try {
            // Map cart items
            const mappedItems = cart.map((item: any) => ({
                productId: item.productId,
                productName: item.productName || item.name,
                unitPrice: item.unitPrice,
                quantity: item.quantity,
                saleUnit: item.variant // 'pack' | 'piece'
            }));

            const orderRequest: CreateGuestOrderRequest = {
                outletId: 'default', // Ideally fetched from context
                staffId: 'guest_user',
                orderType: 'dine_in',
                items: mappedItems,
                total: cartTotal,
                guestPhone: details.phone,
                paymentStatus: paymentMethod === 'Online' ? 'completed' : 'pending',
                paymentMethod: paymentMethod.toLowerCase(),
                transactionId: paymentMethod === 'Online' ? transactionId : undefined,
                notes: details.address ? `Address/Table: ${details.address}` : undefined
            };

            await createGuestOrder(orderRequest, details);

            localStorage.removeItem('guest_cart');
            alert('Order Placed Successfully!');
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

            {/* Payment Method */}
            <div className="bg-slate-900/50 p-4 rounded-xl border border-white/5 space-y-4">
                <h3 className="font-bold text-sm text-slate-400 uppercase tracking-wider mb-2">Payment Method</h3>

                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={() => setPaymentMethod('Cash')}
                        className={`flex-1 p-3 rounded-lg border flex items-center justify-center gap-2 transition-colors ${paymentMethod === 'Cash'
                            ? 'bg-emerald-600/20 border-emerald-500 text-emerald-400'
                            : 'bg-slate-800 border-white/5 text-slate-400 hover:bg-slate-700'
                            }`}
                    >
                        <Banknote className="w-5 h-5" />
                        <span>Cash</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setPaymentMethod('Online')}
                        className={`flex-1 p-3 rounded-lg border flex items-center justify-center gap-2 transition-colors ${paymentMethod === 'Online'
                            ? 'bg-indigo-600/20 border-indigo-500 text-indigo-400'
                            : 'bg-slate-800 border-white/5 text-slate-400 hover:bg-slate-700'
                            }`}
                    >
                        <CreditCard className="w-5 h-5" />
                        <span>Pay Online (UPI)</span>
                    </button>
                </div>

                {/* Online Payment Logic */}
                {paymentMethod === 'Online' && (
                    <div className="space-y-3 pt-2">
                        <div className="bg-indigo-900/20 p-4 rounded-lg border border-indigo-500/30">
                            <p className="text-sm text-indigo-300 mb-3">
                                Pay <b>₹{cartTotal}</b> directly to our UPI ID using any app (GPay, PhonePe, Paytm).
                            </p>

                            <button
                                type="button"
                                onClick={handlePayOnline} // Triggers UPI Intent
                                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-lg shadow-lg shadow-indigo-600/20 mb-3 flex items-center justify-center gap-2"
                            >
                                Pay Now
                            </button>

                            <div className="text-center text-xs text-slate-500 mb-2">- After paying, enter Transaction ID below -</div>

                            <input
                                type="text"
                                value={transactionId}
                                onChange={e => setTransactionId(e.target.value)}
                                placeholder="Enter Transaction ID / UTR (Last 4 digits)"
                                className="w-full bg-slate-800 border border-white/10 rounded-lg p-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none placeholder:text-slate-600"
                            />
                        </div>
                    </div>
                )}
            </div>

            {/* Submit Button */}
            <button
                type="submit"
                form="order-form"
                disabled={isLoading}
                className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-bold py-4 rounded-xl shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all active:scale-95"
            >
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle className="w-5 h-5" />}
                {isLoading ? 'Placing Order...' : (
                    paymentMethod === 'Online'
                        ? `Confirm Payment & Order • ₹${cartTotal}`
                        : `Place Order • ₹${cartTotal}`
                )}
            </button>
        </div>
    );
}
