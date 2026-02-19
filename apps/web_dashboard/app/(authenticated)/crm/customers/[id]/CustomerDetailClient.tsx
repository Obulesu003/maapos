'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '../../../../lib/supabaseClient';
import { getCustomerStats, CustomerStats } from '../../../../lib/api';

interface CustomerDetail {
    id: string;
    name: string;
    phone: string;
    email?: string;
    loyaltyPoints: number;
    totalSpent: number;
    visitCount: number;
    tier: string;
    createdAt: string;
    lastVisit?: string;
    notes?: string;
}

interface Order {
    id: string;
    orderNumber: number;
    total: number;
    status: string;
    createdAt: string;
    items: { productName: string; quantity: number; unitPrice: number }[];
}

interface FavoriteItem {
    productName: string;
    orderCount: number;
    totalQuantity: number;
}

function TierBadge({ tier }: { tier: string }) {
    const colors: Record<string, string> = {
        Bronze: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
        Silver: 'bg-slate-400/20 text-slate-300 border-slate-400/30',
        Gold: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
        Platinum: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30',
    };
    return (
        <span className={`px-3 py-1 rounded-full border text-sm font-medium ${colors[tier] || colors.Bronze}`}>
            {tier}
        </span>
    );
}

function TierProgress({ points, currentTier }: { points: number; currentTier: string }) {
    const tiers = [
        { name: 'Bronze', min: 0 },
        { name: 'Silver', min: 100 },
        { name: 'Gold', min: 500 },
        { name: 'Platinum', min: 1000 },
    ];

    const currentIndex = tiers.findIndex(t => t.name === currentTier);
    const nextTier = tiers[currentIndex + 1];

    if (!nextTier) {
        return (
            <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-xl p-4">
                <p className="text-indigo-400 font-medium">🎉 Maximum Tier Achieved!</p>
                <p className="text-slate-400 text-sm mt-1">You're a Platinum member - our highest tier.</p>
            </div>
        );
    }

    const progress = ((points - tiers[currentIndex].min) / (nextTier.min - tiers[currentIndex].min)) * 100;
    const pointsNeeded = nextTier.min - points;

    return (
        <div className="bg-slate-800/50 rounded-xl p-4">
            <div className="flex justify-between mb-2">
                <span className="text-slate-400 text-sm">Progress to {nextTier.name}</span>
                <span className="text-white font-medium">{pointsNeeded} pts to go</span>
            </div>
            <div className="h-3 bg-slate-700 rounded-full overflow-hidden">
                <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(progress, 100)}%` }}
                />
            </div>
            <div className="flex justify-between mt-2 text-xs text-slate-500">
                <span>{currentTier}</span>
                <span>{nextTier.name}</span>
            </div>
        </div>
    );
}

export default function CustomerDetailClient() {
    const params = useParams();
    const router = useRouter();
    const customerId = params.id as string;

    const [customer, setCustomer] = useState<CustomerDetail | null>(null);
    const [orders, setOrders] = useState<Order[]>([]);
    const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [notes, setNotes] = useState('');
    const [profileStats, setProfileStats] = useState<CustomerStats | null>(null);
    const [isSavingNotes, setIsSavingNotes] = useState(false);
    const [activeTab, setActiveTab] = useState<'orders' | 'favorites' | 'insights'>('orders');

    useEffect(() => {
        if (customerId) loadCustomerData();
    }, [customerId]);

    async function loadCustomerData() {
        try {
            setIsLoading(true);

            // Fetch customer
            const { data: customerData, error: customerError } = await supabase
                .from('customers')
                .select('*')
                .eq('id', customerId)
                .single();

            if (customerError) throw customerError;

            setCustomer({
                id: customerData.id,
                name: customerData.name || 'Unknown',
                phone: customerData.phone,
                email: customerData.email,
                loyaltyPoints: customerData.loyalty_points || 0,
                totalSpent: parseFloat(customerData.total_spent || '0'),
                visitCount: customerData.visit_count || 0,
                tier: customerData.tier || 'Bronze',
                createdAt: customerData.created_at,
                lastVisit: customerData.last_visit,
                notes: customerData.notes || '',
            });
            setNotes(customerData.notes || '');

            // Fetch orders
            const { data: ordersData } = await supabase
                .from('orders')
                .select('*, order_items(*)')
                .eq('customer_id', customerId)
                .order('created_at', { ascending: false })
                .limit(20);

            if (ordersData) {
                setOrders(ordersData.map((o: any) => ({
                    id: o.id,
                    orderNumber: o.order_number || 0,
                    total: parseFloat(o.total_amount || '0'),
                    status: o.status,
                    createdAt: o.created_at,
                    items: (o.order_items || []).map((i: any) => ({
                        productName: i.product_name,
                        quantity: i.quantity,
                        unitPrice: parseFloat(i.unit_price || '0'),
                    })),
                })));
            }

            // Calculate favorites from order items
            const itemCounts: Record<string, { count: number; qty: number }> = {};
            ordersData?.forEach((o: any) => {
                (o.order_items || []).forEach((i: any) => {
                    if (!itemCounts[i.product_name]) {
                        itemCounts[i.product_name] = { count: 0, qty: 0 };
                    }
                    itemCounts[i.product_name].count += 1;
                    itemCounts[i.product_name].qty += i.quantity;
                });
            });

            const favList = Object.entries(itemCounts)
                .map(([name, stats]) => ({
                    productName: name,
                    orderCount: stats.count,
                    totalQuantity: stats.qty,
                }))
                .sort((a, b) => b.orderCount - a.orderCount)
                .slice(0, 10);

            setFavorites(favList);

            // Fetch insights stats
            try {
                const stats = await getCustomerStats(customerId);
                setProfileStats(stats);
            } catch (err) {
                console.error("Failed to load detailed stats", err);
                setProfileStats({
                    totalVisits: 0, totalSpent: 0, averageBill: 0,
                    lastVisit: null, visitsThisWeek: 0, visitsThisMonth: 0,
                    preferredTime: 'N/A', visitsByDay: {}, visitsByHour: {},
                    recentOrders: []
                });
            }

        } catch (e) {
            console.error('Failed to load customer:', e);
        } finally {
            setIsLoading(false);
        }
    }

    async function saveNotes() {
        if (!customer) return;
        setIsSavingNotes(true);
        try {
            await supabase
                .from('customers')
                .update({ notes })
                .eq('id', customer.id);
        } catch (e) {
            console.error('Failed to save notes:', e);
        } finally {
            setIsSavingNotes(false);
        }
    }

    if (isLoading) {
        return (
            <div className="min-h-screen bg-slate-900 flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
            </div>
        );
    }

    if (!customer) {
        return (
            <div className="min-h-screen bg-slate-900 flex items-center justify-center">
                <div className="text-center">
                    <p className="text-slate-400 text-xl mb-4">Customer not found</p>
                    <Link href="/crm" className="text-indigo-400 hover:underline">← Back to CRM</Link>
                </div>
            </div>
        );
    }

    const avgOrderValue = orders.length > 0 ? customer.totalSpent / orders.length : 0;

    return (
        <div className="min-h-screen bg-slate-900 p-6">
            <div className="max-w-6xl mx-auto">
                {/* Header */}
                <div className="flex items-center gap-4 mb-6">
                    <button onClick={() => router.back()} className="text-slate-400 hover:text-white">
                        ← Back
                    </button>
                    <h1 className="text-2xl font-bold text-white">Customer Profile</h1>
                </div>

                {/* Profile Card */}
                <div className="bg-slate-800 rounded-2xl p-6 mb-6 border border-slate-700">
                    <div className="flex flex-col md:flex-row md:items-center gap-6">
                        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0">
                            <span className="text-3xl font-bold text-white">
                                {customer.name.charAt(0).toUpperCase()}
                            </span>
                        </div>
                        <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                                <h2 className="text-2xl font-bold text-white">{customer.name}</h2>
                                <TierBadge tier={customer.tier} />
                            </div>
                            <div className="flex flex-wrap gap-4 text-slate-400">
                                <span>📱 {customer.phone}</span>
                                {customer.email && <span>✉️ {customer.email}</span>}
                                <span>📅 Member since {new Date(customer.createdAt).toLocaleDateString()}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
                        <p className="text-slate-400 text-sm">Loyalty Points</p>
                        <p className="text-2xl font-bold text-amber-400">{customer.loyaltyPoints}</p>
                    </div>
                    <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
                        <p className="text-slate-400 text-sm">Total Spent</p>
                        <p className="text-2xl font-bold text-green-400">₹{customer.totalSpent.toLocaleString()}</p>
                    </div>
                    <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
                        <p className="text-slate-400 text-sm">Total Visits</p>
                        <p className="text-2xl font-bold text-white">{customer.visitCount}</p>
                    </div>
                    <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
                        <p className="text-slate-400 text-sm">Avg Order Value</p>
                        <p className="text-2xl font-bold text-indigo-400">₹{avgOrderValue.toFixed(0)}</p>
                    </div>
                </div>

                {/* Tier Progress */}
                <div className="mb-6">
                    <TierProgress points={customer.loyaltyPoints} currentTier={customer.tier} />
                </div>

                {/* Tabs */}
                <div className="flex gap-2 mb-4 border-b border-slate-700">
                    {(['orders', 'favorites', 'insights'] as const).map(tab => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            className={`px-4 py-2 font-medium transition-colors ${activeTab === tab
                                ? 'text-indigo-400 border-b-2 border-indigo-400'
                                : 'text-slate-400 hover:text-white'
                                }`}
                        >
                            {tab === 'orders' && '📦 Order History'}
                            {tab === 'favorites' && '⭐ Favorite Items'}
                            {tab === 'insights' && '📊 Insights'}
                        </button>
                    ))}
                </div>

                {/* Tab Content */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Main Content */}
                    <div className="lg:col-span-2">
                        {activeTab === 'orders' && (
                            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
                                <div className="p-4 border-b border-slate-700">
                                    <h3 className="font-bold text-white">Recent Orders</h3>
                                </div>
                                {orders.length === 0 ? (
                                    <div className="p-8 text-center text-slate-400">No orders yet</div>
                                ) : (
                                    <div className="divide-y divide-slate-700">
                                        {orders.map(order => (
                                            <div key={order.id} className="p-4 hover:bg-slate-700/30 transition-colors">
                                                <div className="flex justify-between items-start mb-2">
                                                    <div>
                                                        <span className="text-white font-medium">Order #{order.orderNumber || order.id.slice(0, 8)}</span>
                                                        <span className={`ml-2 px-2 py-0.5 rounded text-xs ${order.status === 'completed' ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'
                                                            }`}>
                                                            {order.status}
                                                        </span>
                                                    </div>
                                                    <span className="text-green-400 font-bold">₹{order.total.toLocaleString()}</span>
                                                </div>
                                                <p className="text-slate-400 text-sm mb-2">
                                                    {new Date(order.createdAt).toLocaleDateString()} at {new Date(order.createdAt).toLocaleTimeString()}
                                                </p>
                                                <div className="text-slate-500 text-sm">
                                                    {order.items.map((item, i) => (
                                                        <span key={i}>
                                                            {item.productName} x{item.quantity}
                                                            {i < order.items.length - 1 && ', '}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                        </div>
                        )}

                        {activeTab === 'favorites' && (
                            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
                                <div className="p-4 border-b border-slate-700">
                                    <h3 className="font-bold text-white">Most Ordered Items</h3>
                                </div>
                                {favorites.length === 0 ? (
                                    <div className="p-8 text-center text-slate-400">No data yet</div>
                                ) : (
                                    <div className="divide-y divide-slate-700">
                                        {favorites.map((item, i) => (
                                            <div key={item.productName} className="p-4 flex items-center gap-4">
                                                <span className="w-8 h-8 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold">
                                                    {i + 1}
                                                </span>
                                                <div className="flex-1">
                                                    <p className="text-white font-medium">{item.productName}</p>
                                                    <p className="text-slate-400 text-sm">
                                                        Ordered {item.orderCount} times ({item.totalQuantity} units)
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'insights' && (
                            <div className="space-y-4">
                                <div className="bg-slate-800 rounded-xl border border-slate-700 p-6">
                                    <h3 className="font-bold text-white mb-4">Visit Patterns</h3>
                                    {profileStats ? (
                                        <div className="space-y-6">
                                            {/* Weekly Pattern Chart */}
                                            <div>
                                                <p className="text-sm text-slate-400 mb-3 font-medium uppercase tracking-wider">Weekly Frequency</p>
                                                <div className="flex items-end h-24 gap-2">
                                                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => {
                                                        const count = profileStats.visitsByDay[day] || 0;
                                                        const max = Math.max(...Object.values(profileStats.visitsByDay), 1);
                                                        const height = Math.max((count / max) * 100, 5); // Min 5% height
                                                        return (
                                                            <div key={day} className="flex flex-col items-center gap-2 flex-1 group relative">
                                                                <div className="w-full h-full flex items-end bg-slate-700/30 rounded-t-lg overflow-hidden">
                                                                    <div
                                                                        className={`w-full transition-all duration-500 ${count > 0 ? 'bg-indigo-500 group-hover:bg-indigo-400' : 'bg-transparent'}`}
                                                                        style={{ height: `${height}%` }}
                                                                    />
                                                                </div>
                                                                <span className="text-xs text-slate-500 font-medium">{day}</span>
                                                                {count > 0 && (
                                                                    <div className="absolute -top-8 bg-slate-900 border border-slate-700 px-2 py-1 rounded text-xs text-white opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10">
                                                                        {count} visits
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {/* Busy Hours */}
                                                <div className="bg-slate-700/30 rounded-xl p-4 border border-slate-700/50">
                                                    <p className="text-sm text-slate-400 mb-3 font-medium uppercase tracking-wider">Most Active Hours</p>
                                                    <div className="flex flex-wrap gap-2">
                                                        {Object.entries(profileStats.visitsByHour)
                                                            .sort(([, a], [, b]) => b - a)
                                                            .slice(0, 5)
                                                            .map(([hour, count]) => (
                                                                <span key={hour} className="text-sm bg-slate-800 text-indigo-300 px-3 py-1.5 rounded-lg border border-slate-600/50 flex items-center gap-2">
                                                                    🕒 {hour} <span className="text-slate-500 font-bold bg-slate-900 px-1.5 rounded-md text-xs">{count}</span>
                                                                </span>
                                                            ))}
                                                        {Object.keys(profileStats.visitsByHour).length === 0 && (
                                                            <span className="text-slate-500 text-sm italic">Not enough data</span>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Preferred Time */}
                                                <div className="bg-slate-700/30 rounded-xl p-4 border border-slate-700/50 flex items-center justify-between">
                                                    <div>
                                                        <p className="text-sm text-slate-400 font-medium uppercase tracking-wider mb-1">Preferred Time</p>
                                                        <p className="text-2xl font-bold text-white">{profileStats.preferredTime}</p>
                                                    </div>
                                                    <div className="text-4xl bg-slate-800 w-16 h-16 rounded-full flex items-center justify-center border border-slate-600/50">
                                                        {profileStats.preferredTime === 'Morning' ? '🌅' : profileStats.preferredTime === 'Afternoon' ? '☀️' : '🌙'}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="py-8 text-center text-slate-500">Loading visit patterns...</div>
                                    )}
                                </div>

                                <div className="bg-slate-800 rounded-xl border border-slate-700 p-6">
                                    <h3 className="font-bold text-white mb-4">Spending Summary</h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="bg-slate-700/50 rounded-lg p-4">
                                            <p className="text-slate-400 text-sm">Total Lifetime Spend</p>
                                            <p className="text-xl font-bold text-green-400">₹{customer.totalSpent.toLocaleString()}</p>
                                        </div>
                                        <div className="bg-slate-700/50 rounded-lg p-4">
                                            <p className="text-slate-400 text-sm">Average Order</p>
                                            <p className="text-xl font-bold text-indigo-400">₹{avgOrderValue.toFixed(0)}</p>
                                        </div>
                                        <div className="bg-slate-700/50 rounded-lg p-4">
                                            <p className="text-slate-400 text-sm">Points Earned</p>
                                            <p className="text-xl font-bold text-amber-400">{customer.loyaltyPoints}</p>
                                        </div>
                                        <div className="bg-slate-700/50 rounded-lg p-4">
                                            <p className="text-slate-400 text-sm">Last Visit</p>
                                            <p className="text-xl font-bold text-white">
                                                {customer.lastVisit ? new Date(customer.lastVisit).toLocaleDateString() : '-'}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {favorites.length > 0 && (
                                    <div className="bg-slate-800 rounded-xl border border-slate-700 p-6">
                                        <h3 className="font-bold text-white mb-4">Top 3 Favorites</h3>
                                        <div className="space-y-2">
                                            {favorites.slice(0, 3).map((item, i) => (
                                                <div key={item.productName} className="flex items-center gap-3">
                                                    <span className="text-2xl">{i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}</span>
                                                    <span className="text-white">{item.productName}</span>
                                                    <span className="text-slate-400 text-sm ml-auto">x{item.totalQuantity}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Sidebar - Notes */}
                    <div>
                        <div className="bg-slate-800 rounded-xl border border-slate-700 p-4">
                            <h3 className="font-bold text-white mb-3">📝 Customer Notes</h3>
                            <textarea
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="Add notes about this customer..."
                                className="w-full h-40 bg-slate-900 border border-slate-700 rounded-lg p-3 text-white placeholder-slate-500 resize-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                            />
                            <button
                                onClick={saveNotes}
                                disabled={isSavingNotes}
                                className="w-full mt-3 py-2 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500 disabled:opacity-50"
                            >
                                {isSavingNotes ? 'Saving...' : 'Save Notes'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
