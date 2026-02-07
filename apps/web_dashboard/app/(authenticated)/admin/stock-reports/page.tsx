'use client';

import { useState, useEffect } from 'react';
import * as api from '../../lib/api';
import { InventoryReport, InventoryTransaction } from '../../lib/api';
import { motion, AnimatePresence } from 'framer-motion';

export default function StockReportsPage() {
    const [report, setReport] = useState<InventoryReport | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
    const [filterType, setFilterType] = useState<string>('all');

    useEffect(() => {
        fetchReport();
    }, [selectedDate]);

    const fetchReport = async () => {
        setIsLoading(true);
        try {
            const data = await api.getInventoryReport(selectedDate);
            setReport(data);
            setError(null);
        } catch (err: any) {
            console.error('Failed to fetch report:', err);
            setError('Failed to load inventory report. Make sure the backend is running.');
        } finally {
            setIsLoading(false);
        }
    };

    const filteredTransactions = report?.transactions.filter(t =>
        filterType === 'all' || t.type === filterType
    ) || [];

    return (
        <div className="min-h-screen bg-slate-950 p-6 md:p-8">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-white tracking-tight">Stock Reports</h1>
                        <p className="text-slate-400 mt-1">Detailed inventory transaction history</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <input
                            type="date"
                            value={selectedDate}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
                        />
                        <button
                            onClick={fetchReport}
                            className="p-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl transition-all"
                            title="Refresh"
                        >
                            🔄
                        </button>
                    </div>
                </div>

                {isLoading ? (
                    <div className="flex items-center justify-center py-40">
                        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
                    </div>
                ) : error ? (
                    <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-8 text-center">
                        <p className="text-red-400 font-medium mb-4">{error}</p>
                        <button
                            onClick={fetchReport}
                            className="px-6 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg transition-all"
                        >
                            Retry
                        </button>
                    </div>
                ) : report ? (
                    <>
                        {/* Stats Overview */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                            <StatCard title="Total Items" value={report.summary.totalItems} icon="📦" color="text-slate-300" />
                            <StatCard title="Sold Today" value={report.summary.totalSold} icon="💸" color="text-emerald-400" />
                            <StatCard title="Restocks" value={report.summary.totalPurchased} icon="🚚" color="text-blue-400" />
                            <StatCard title="Wastage" value={report.summary.totalWasted} icon="🗑️" color="text-red-400" />
                        </div>

                        {/* Transactions Section */}
                        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
                            <div className="p-6 border-b border-slate-800 flex justify-between items-center">
                                <h2 className="text-xl font-bold text-white">Daily Transactions</h2>
                                <div className="flex gap-2">
                                    {['all', 'sale', 'purchase', 'wastage', 'adjustment'].map(type => (
                                        <button
                                            key={type}
                                            onClick={() => setFilterType(type)}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all ${filterType === type
                                                    ? 'bg-indigo-600 text-white shadow-[0_0_15px_rgba(79,70,229,0.4)]'
                                                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                                                }`}
                                        >
                                            {type}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead className="bg-slate-800/50 text-slate-500 text-xs uppercase tracking-widest font-bold">
                                        <tr>
                                            <th className="p-6">Time</th>
                                            <th className="p-6">Type</th>
                                            <th className="p-6">Action / Notes</th>
                                            <th className="p-6 text-right">Qty Change</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-800/50">
                                        <AnimatePresence mode='popLayout'>
                                            {filteredTransactions.length > 0 ? (
                                                filteredTransactions.map((t, idx) => (
                                                    <motion.tr
                                                        initial={{ opacity: 0, y: 10 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        key={t.id || idx}
                                                        className="hover:bg-slate-800/30 transition-colors group"
                                                    >
                                                        <td className="p-6 text-slate-400 font-mono text-sm">
                                                            {new Date(t.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                        </td>
                                                        <td className="p-6">
                                                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter ${t.type === 'sale' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                                                                    t.type === 'purchase' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' :
                                                                        'bg-red-500/10 text-red-400 border border-red-500/20'
                                                                }`}>
                                                                {t.type}
                                                            </span>
                                                        </td>
                                                        <td className="p-6">
                                                            <p className="text-white font-medium group-hover:text-indigo-300 transition-colors">{t.notes || 'No details provided'}</p>
                                                            {t.itemName && <p className="text-xs text-slate-500 mt-0.5">{t.itemName}</p>}
                                                        </td>
                                                        <td className={`p-6 text-right font-bold text-lg ${t.quantity > 0 ? 'text-blue-400' : 'text-red-400'
                                                            }`}>
                                                            {t.quantity > 0 ? '+' : ''}{t.quantity.toFixed(3)}
                                                        </td>
                                                    </motion.tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan={4} className="p-20 text-center text-slate-500 italic">
                                                        No transactions found for this selection
                                                    </td>
                                                </tr>
                                            )}
                                        </AnimatePresence>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </>
                ) : null}
            </div>
        </div>
    );
}

function StatCard({ title, value, icon, color }: { title: string; value: number | string; icon: string; color: string }) {
    return (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-slate-800 flex items-center justify-center text-2xl">
                    {icon}
                </div>
                <div>
                    <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">{title}</p>
                    <p className={`text-2xl font-black mt-0.5 ${color}`}>{value}</p>
                </div>
            </div>
        </div>
    );
}
