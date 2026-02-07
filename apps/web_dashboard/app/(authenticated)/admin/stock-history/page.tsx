'use client';

import { useState, useEffect } from 'react';
import {
    getStockHistory,
    getStockInsights,
    getStockAlerts,
    getPriceHistory,
    StockHistoryEntry,
    StockInsights,
    StockAlert,
    PriceHistoryEntry
} from '../../../lib/api';

// Icons
const TrendingUp = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>;
const TrendingDown = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 17h8m0 0V9m0 8l-8-8-4 4-6-6" /></svg>;
const Package = () => <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>;
const AlertTriangle = () => <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>;
const DollarSign = () => <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
const Clock = () => <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
const Filter = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" /></svg>;
const Download = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>;

export default function StockHistoryPage() {
    const [loading, setLoading] = useState(true);
    const [insights, setInsights] = useState<StockInsights | null>(null);
    const [history, setHistory] = useState<StockHistoryEntry[]>([]);
    const [alerts, setAlerts] = useState<StockAlert[]>([]);
    const [priceHistory, setPriceHistory] = useState<PriceHistoryEntry[]>([]);

    // Filters
    const [actionFilter, setActionFilter] = useState<string>('');
    const [dateFrom, setDateFrom] = useState<string>('');
    const [dateTo, setDateTo] = useState<string>('');
    const [activeTab, setActiveTab] = useState<'overview' | 'history' | 'prices' | 'alerts'>('overview');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        loadData();
    }, []);

    useEffect(() => {
        if (activeTab === 'history') {
            loadHistory();
        }
    }, [actionFilter, dateFrom, dateTo, activeTab]);

    const loadData = async () => {
        try {
            setLoading(true);
            setError(null);
            const [insightsData, alertsData] = await Promise.all([
                getStockInsights(),
                getStockAlerts().catch(() => []) // Handle missing table
            ]);
            setInsights(insightsData);
            setAlerts(alertsData);
        } catch (err: any) {
            console.error('Failed to load stock insights:', err);
            if (err.message?.includes('does not exist') || err.message?.includes('relation')) {
                setError('Database tables not found. Please run migrations/stock_history_schema.sql in Supabase first.');
            } else {
                setError('Failed to load data. Please check console for details.');
            }
        } finally {
            setLoading(false);
        }
    };

    const loadHistory = async () => {
        try {
            const data = await getStockHistory({
                actionType: actionFilter || undefined,
                dateFrom: dateFrom || undefined,
                dateTo: dateTo || undefined,
                limit: 100
            });
            setHistory(data);
        } catch (error) {
            console.error('Failed to load history:', error);
        }
    };

    const loadPriceHistory = async () => {
        try {
            const data = await getPriceHistory();
            setPriceHistory(data);
        } catch (error) {
            console.error('Failed to load price history:', error);
        }
    };

    useEffect(() => {
        if (activeTab === 'prices') {
            loadPriceHistory();
        }
    }, [activeTab]);

    const formatCurrency = (amount: number) => `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' });

    const getActionBadge = (action: string) => {
        const styles: Record<string, string> = {
            sale: 'bg-red-500/20 text-red-400',
            restock: 'bg-green-500/20 text-green-400',
            wastage: 'bg-orange-500/20 text-orange-400',
            adjustment: 'bg-blue-500/20 text-blue-400',
            initial: 'bg-purple-500/20 text-purple-400',
            transfer: 'bg-cyan-500/20 text-cyan-400'
        };
        return <span className={`px-2 py-1 rounded-full text-xs font-medium ${styles[action] || 'bg-gray-500/20 text-gray-400'}`}>{action}</span>;
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-cyan-500"></div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-6">
                <div className="bg-slate-800/50 backdrop-blur border border-orange-500/50 rounded-xl p-8 max-w-lg text-center">
                    <div className="text-orange-400 text-5xl mb-4">⚠️</div>
                    <h2 className="text-xl font-bold text-white mb-2">Setup Required</h2>
                    <p className="text-slate-400 mb-4">{error}</p>
                    <div className="bg-slate-900 rounded-lg p-4 text-left">
                        <p className="text-cyan-400 text-sm font-mono">migrations/stock_history_schema.sql</p>
                        <p className="text-slate-500 text-xs mt-1">Run this in Supabase SQL Editor</p>
                    </div>
                    <button
                        onClick={() => loadData()}
                        className="mt-4 px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg transition"
                    >
                        Retry
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6">
            <div className="max-w-7xl mx-auto space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold text-white">Stock History</h1>
                        <p className="text-slate-400 mt-1">Complete inventory insights and movement tracking</p>
                    </div>
                    <button className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg transition">
                        <Download /> Export Report
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex gap-2 border-b border-slate-700 pb-2">
                    {['overview', 'history', 'prices', 'alerts'].map((tab) => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab as any)}
                            className={`px-4 py-2 rounded-t-lg font-medium transition ${activeTab === tab
                                ? 'bg-slate-700 text-white'
                                : 'text-slate-400 hover:text-white hover:bg-slate-800'
                                }`}
                        >
                            {tab.charAt(0).toUpperCase() + tab.slice(1)}
                        </button>
                    ))}
                </div>

                {/* Overview Tab */}
                {activeTab === 'overview' && insights && (
                    <>
                        {/* Summary Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-slate-800/50 backdrop-blur border border-slate-700 rounded-xl p-5">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-slate-400 text-sm">Total Items</p>
                                        <p className="text-2xl font-bold text-white mt-1">{insights.totalItems}</p>
                                    </div>
                                    <div className="p-3 bg-cyan-500/20 rounded-xl text-cyan-400"><Package /></div>
                                </div>
                            </div>

                            <div className="bg-slate-800/50 backdrop-blur border border-slate-700 rounded-xl p-5">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-slate-400 text-sm">Stock Value (Cost)</p>
                                        <p className="text-2xl font-bold text-white mt-1">{formatCurrency(insights.totalStockValueCost)}</p>
                                    </div>
                                    <div className="p-3 bg-blue-500/20 rounded-xl text-blue-400"><DollarSign /></div>
                                </div>
                            </div>

                            <div className="bg-slate-800/50 backdrop-blur border border-slate-700 rounded-xl p-5">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-slate-400 text-sm">Potential Profit</p>
                                        <p className="text-2xl font-bold text-green-400 mt-1">{formatCurrency(insights.potentialProfit)}</p>
                                    </div>
                                    <div className="p-3 bg-green-500/20 rounded-xl text-green-400"><TrendingUp /></div>
                                </div>
                            </div>

                            <div className="bg-slate-800/50 backdrop-blur border border-slate-700 rounded-xl p-5">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-slate-400 text-sm">Low Stock Alerts</p>
                                        <p className="text-2xl font-bold text-orange-400 mt-1">{insights.lowStockCount}</p>
                                    </div>
                                    <div className="p-3 bg-orange-500/20 rounded-xl text-orange-400"><AlertTriangle /></div>
                                </div>
                            </div>
                        </div>

                        {/* Charts Row */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Consumption Chart */}
                            <div className="bg-slate-800/50 backdrop-blur border border-slate-700 rounded-xl p-5">
                                <h3 className="text-lg font-semibold text-white mb-4">7-Day Consumption</h3>
                                <div className="flex items-end gap-2 h-40">
                                    {insights.consumptionByDay.map((day, i) => {
                                        const max = Math.max(...insights.consumptionByDay.map(d => d.quantity)) || 1;
                                        const height = (day.quantity / max) * 100;
                                        return (
                                            <div key={i} className="flex-1 flex flex-col items-center gap-2">
                                                <div
                                                    className="w-full bg-gradient-to-t from-cyan-600 to-cyan-400 rounded-t"
                                                    style={{ height: `${Math.max(height, 5)}%` }}
                                                />
                                                <span className="text-xs text-slate-400">{day.date.slice(5)}</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Top Sellers */}
                            <div className="bg-slate-800/50 backdrop-blur border border-slate-700 rounded-xl p-5">
                                <h3 className="text-lg font-semibold text-white mb-4">Top Sellers (30 days)</h3>
                                <div className="space-y-3">
                                    {insights.topSellers.slice(0, 5).map((item, i) => {
                                        const max = insights.topSellers[0]?.soldCount || 1;
                                        const width = (item.soldCount / max) * 100;
                                        return (
                                            <div key={i} className="space-y-1">
                                                <div className="flex justify-between text-sm">
                                                    <span className="text-white">{item.name}</span>
                                                    <span className="text-slate-400">{item.soldCount.toFixed(1)} units</span>
                                                </div>
                                                <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                                                    <div
                                                        className="h-full bg-gradient-to-r from-green-600 to-green-400 rounded-full"
                                                        style={{ width: `${width}%` }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {insights.topSellers.length === 0 && (
                                        <p className="text-slate-400 text-center py-4">No sales data yet</p>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Slow Movers */}
                        {insights.slowMovers.length > 0 && (
                            <div className="bg-slate-800/50 backdrop-blur border border-slate-700 rounded-xl p-5">
                                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                                    <Clock /> Slow Moving Items
                                </h3>
                                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                                    {insights.slowMovers.map((item, i) => (
                                        <div key={i} className="bg-slate-700/50 rounded-lg p-3 text-center">
                                            <p className="text-white font-medium truncate">{item.name}</p>
                                            <p className="text-orange-400 text-sm">{item.daysSinceMovement} days idle</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </>
                )}

                {/* History Tab */}
                {activeTab === 'history' && (
                    <div className="bg-slate-800/50 backdrop-blur border border-slate-700 rounded-xl overflow-hidden">
                        {/* Filters */}
                        <div className="p-4 border-b border-slate-700 flex flex-wrap gap-4 items-center">
                            <div className="flex items-center gap-2 text-slate-400">
                                <Filter /> Filters:
                            </div>
                            <select
                                value={actionFilter}
                                onChange={(e) => setActionFilter(e.target.value)}
                                className="bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white"
                            >
                                <option value="">All Actions</option>
                                <option value="sale">Sales</option>
                                <option value="restock">Restocks</option>
                                <option value="wastage">Wastage</option>
                                <option value="adjustment">Adjustments</option>
                            </select>
                            <input
                                type="date"
                                value={dateFrom}
                                onChange={(e) => setDateFrom(e.target.value)}
                                className="bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white"
                            />
                            <span className="text-slate-400">to</span>
                            <input
                                type="date"
                                value={dateTo}
                                onChange={(e) => setDateTo(e.target.value)}
                                className="bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white"
                            />
                        </div>

                        {/* Table */}
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-slate-700/50">
                                    <tr>
                                        <th className="text-left text-slate-400 text-sm font-medium px-4 py-3">Date</th>
                                        <th className="text-left text-slate-400 text-sm font-medium px-4 py-3">Item</th>
                                        <th className="text-left text-slate-400 text-sm font-medium px-4 py-3">Variant</th>
                                        <th className="text-left text-slate-400 text-sm font-medium px-4 py-3">Action</th>
                                        <th className="text-right text-slate-400 text-sm font-medium px-4 py-3">Change</th>
                                        <th className="text-right text-slate-400 text-sm font-medium px-4 py-3">After</th>
                                        <th className="text-left text-slate-400 text-sm font-medium px-4 py-3">Staff</th>
                                        <th className="text-left text-slate-400 text-sm font-medium px-4 py-3">Notes</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {history.map((h) => (
                                        <tr key={h.id} className="border-t border-slate-700/50 hover:bg-slate-700/30">
                                            <td className="px-4 py-3 text-slate-300 text-sm">{formatDate(h.createdAt)}</td>
                                            <td className="px-4 py-3 text-white font-medium">{h.itemName}</td>
                                            <td className="px-4 py-3 text-slate-400">{h.variantName || '-'}</td>
                                            <td className="px-4 py-3">{getActionBadge(h.actionType)}</td>
                                            <td className={`px-4 py-3 text-right font-mono ${h.quantityChange >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                                {h.quantityChange >= 0 ? '+' : ''}{h.quantityChange.toFixed(2)}
                                            </td>
                                            <td className="px-4 py-3 text-right text-white font-mono">{h.quantityAfter.toFixed(2)}</td>
                                            <td className="px-4 py-3 text-slate-400">{h.staffName || '-'}</td>
                                            <td className="px-4 py-3 text-slate-400 text-sm max-w-xs truncate">{h.notes || '-'}</td>
                                        </tr>
                                    ))}
                                    {history.length === 0 && (
                                        <tr>
                                            <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                                                No history records found
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* Price History Tab */}
                {activeTab === 'prices' && (
                    <div className="bg-slate-800/50 backdrop-blur border border-slate-700 rounded-xl overflow-hidden">
                        <div className="p-4 border-b border-slate-700">
                            <h3 className="text-lg font-semibold text-white">Price Change History</h3>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-slate-700/50">
                                    <tr>
                                        <th className="text-left text-slate-400 text-sm font-medium px-4 py-3">Date</th>
                                        <th className="text-left text-slate-400 text-sm font-medium px-4 py-3">Item</th>
                                        <th className="text-right text-slate-400 text-sm font-medium px-4 py-3">Cost Price</th>
                                        <th className="text-right text-slate-400 text-sm font-medium px-4 py-3">Sell Price</th>
                                        <th className="text-left text-slate-400 text-sm font-medium px-4 py-3">Changed By</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {priceHistory.map((p) => (
                                        <tr key={p.id} className="border-t border-slate-700/50 hover:bg-slate-700/30">
                                            <td className="px-4 py-3 text-slate-300 text-sm">{formatDate(p.createdAt)}</td>
                                            <td className="px-4 py-3 text-white font-medium">{p.itemName}</td>
                                            <td className="px-4 py-3 text-right">
                                                <span className="text-slate-400 line-through mr-2">{formatCurrency(p.oldCostPrice || 0)}</span>
                                                <span className="text-white">{formatCurrency(p.newCostPrice || 0)}</span>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <span className="text-slate-400 line-through mr-2">{formatCurrency(p.oldSellPrice || 0)}</span>
                                                <span className="text-green-400">{formatCurrency(p.newSellPrice || 0)}</span>
                                            </td>
                                            <td className="px-4 py-3 text-slate-400">{p.changedBy || '-'}</td>
                                        </tr>
                                    ))}
                                    {priceHistory.length === 0 && (
                                        <tr>
                                            <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                                                No price changes recorded
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* Alerts Tab */}
                {activeTab === 'alerts' && (
                    <div className="bg-slate-800/50 backdrop-blur border border-slate-700 rounded-xl p-5">
                        <h3 className="text-lg font-semibold text-white mb-4">Active Alerts</h3>
                        {alerts.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {alerts.map((alert) => (
                                    <div key={alert.id} className="bg-slate-700/50 rounded-lg p-4 border border-slate-600">
                                        <div className="flex items-start justify-between">
                                            <div>
                                                <p className="text-white font-medium">{alert.itemName || 'Global'}</p>
                                                <p className="text-slate-400 text-sm capitalize">{alert.alertType.replace('_', ' ')}</p>
                                            </div>
                                            <span className={`px-2 py-1 rounded text-xs ${alert.isTriggered ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400'}`}>
                                                {alert.isTriggered ? 'Triggered' : 'OK'}
                                            </span>
                                        </div>
                                        <p className="text-slate-400 text-sm mt-2">Threshold: {alert.threshold}</p>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-slate-400 text-center py-8">No alerts configured</p>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
