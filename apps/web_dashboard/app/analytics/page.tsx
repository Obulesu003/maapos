'use client';

import { useState, useEffect } from 'react';
import * as api from '../lib/api';
import BarChart from '../components/charts/BarChart';
import PieChart from '../components/charts/PieChart';

interface AnalyticsData {
  todaySales: number;
  grossSales?: number;
  netSales?: number;
  totalTax?: number;
  totalDiscount?: number;
  ordersToday: number;
  avgOrderValue: number;
  activeTables: number;
  hourlySales: { label: string; value: number }[];
  paymentMethods: { label: string; value: number; color: string }[];
  topItems: { label: string; value: number; color?: string }[];
  categoryPerformance?: { label: string; value: number }[];
  staffPerformance?: { name: string; orders: number; sales: number }[];
  comparisons?: { sales: number; orders: number; avgValue: number };
}

export default function AnalyticsPage() {
  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'custom'>('today');
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [customRange, setCustomRange] = useState<{ start: string; end: string }>({ start: '', end: '' });

  useEffect(() => {
    if (period !== 'custom') {
      fetchAnalytics();
    } else if (customRange.start && customRange.end) {
      fetchAnalytics();
    }
  }, [period, customRange]);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const result = await api.getAnalytics(
        period,
        period === 'custom' ? new Date(customRange.start) : undefined,
        period === 'custom' ? new Date(customRange.end) : undefined
      );
      setData(result);
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  const safeData = data || {
    todaySales: 0,
    grossSales: 0,
    netSales: 0,
    totalTax: 0,
    totalDiscount: 0,
    ordersToday: 0,
    avgOrderValue: 0,
    activeTables: 0,
    hourlySales: [],
    paymentMethods: [],
    topItems: [],
    categoryPerformance: [],
    staffPerformance: [],
    comparisons: { sales: 0, orders: 0, avgValue: 0 }
  };

  return (
    <div className="min-h-screen bg-slate-950 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">Business Intelligence</h1>
            <p className="text-slate-400 mt-1">Real-time performance metrics</p>
          </div>
          <div className="flex gap-2">
            {(['today', 'week', 'month'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-4 py-2 rounded-lg font-medium transition ${period === p
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                  }`}
              >
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </button>
            ))}
            <button
              onClick={() => setShowDatePicker(true)}
              className={`px-4 py-2 rounded-lg font-medium transition ${period === 'custom'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                }`}
            >
              From - To
            </button>
          </div>
        </div>

        {/* Date Picker Modal */}
        {showDatePicker && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 w-96">
              <h3 className="text-xl font-bold text-white mb-4">Select Date Range</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-slate-400 mb-1">Start Date</label>
                  <input
                    type="date"
                    className="w-full bg-slate-800 border-none rounded-lg p-2 text-white"
                    value={customRange.start}
                    onChange={(e) => setCustomRange(prev => ({ ...prev, start: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">End Date</label>
                  <input
                    type="date"
                    className="w-full bg-slate-800 border-none rounded-lg p-2 text-white"
                    value={customRange.end}
                    onChange={(e) => setCustomRange(prev => ({ ...prev, end: e.target.value }))}
                  />
                </div>
                <div className="flex gap-2 mt-4">
                  <button
                    onClick={() => setShowDatePicker(false)}
                    className="flex-1 px-4 py-2 bg-slate-800 text-white rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      if (customRange.start && customRange.end) {
                        setPeriod('custom');
                        setShowDatePicker(false);
                        fetchAnalytics();
                      }
                    }}
                    className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg"
                  >
                    Apply
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-40">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
          </div>
        ) : (
          <>
            {/* Revenue Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <SummaryCard
                title="Net Revenue"
                value={`₹${safeData.netSales?.toLocaleString() ?? safeData.todaySales.toLocaleString()}`}
                change={safeData.comparisons?.sales ?? 0}
                icon="💰"
                color="text-emerald-400"
              />
              <SummaryCard
                title="Gross Sales"
                value={`₹${safeData.grossSales?.toLocaleString() ?? '0'}`}
                icon="📈"
                color="text-blue-400"
              />
              <SummaryCard
                title="Tax Collected"
                value={`₹${safeData.totalTax?.toLocaleString() ?? '0'}`}
                icon="🏛️"
                color="text-purple-400"
              />
              <SummaryCard
                title="Discounts Given"
                value={`₹${safeData.totalDiscount?.toLocaleString() ?? '0'}`}
                icon="🏷️"
                color="text-red-400"
              />
            </div>

            {/* Operational Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <SummaryCard
                title="Total Orders"
                value={safeData.ordersToday.toString()}
                change={safeData.comparisons?.orders ?? 0}
                icon="🧾"
                color="text-slate-300"
              />
              <SummaryCard
                title="Avg Order Value"
                value={`₹${safeData.avgOrderValue}`}
                change={safeData.comparisons?.avgValue ?? 0}
                icon="📊"
                color="text-amber-400"
              />
              <SummaryCard
                title="Active Tables"
                value={safeData.activeTables.toString()}
                changeLabel="Occupied"
                icon="🪑"
                color="text-indigo-400"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
              {/* Sales Trend */}
              <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-6">
                <h3 className="text-lg font-bold text-white mb-6">Sales Trend (Hourly)</h3>
                <BarChart data={safeData.hourlySales} height={300} />
              </div>

              {/* Payment Methods */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col">
                <h3 className="text-lg font-bold text-white mb-6">Payment Methods</h3>
                <div className="flex-1 flex justify-center items-center">
                  <PieChart data={safeData.paymentMethods} size={220} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
              {/* Category Sales - NEW */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <h3 className="text-lg font-bold text-white mb-6">Sales by Category</h3>
                <div className="space-y-4">
                  {safeData.categoryPerformance?.map((cat, i) => (
                    <div key={i} className="flex justify-between items-center">
                      <span className="text-slate-300">{cat.label}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">₹{cat.value.toLocaleString()}</span>
                        <div className="h-1.5 w-16 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-indigo-500"
                            style={{ width: `${Math.min((cat.value / safeData.todaySales) * 100, 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                  {(!safeData.categoryPerformance || safeData.categoryPerformance.length === 0) && (
                    <p className="text-slate-500 text-center py-4">No data available</p>
                  )}
                </div>
              </div>

              {/* Top Items */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <h3 className="text-lg font-bold text-white mb-6">Top Selling Items</h3>
                <div className="space-y-3">
                  {safeData.topItems.map((item, i) => (
                    <div key={i} className="flex items-center bg-slate-800/50 p-3 rounded-lg border border-slate-700/50">
                      <span className={`flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold mr-3 ${i === 0 ? 'bg-yellow-500/20 text-yellow-500' : 'bg-slate-700 text-slate-400'}`}>
                        {i + 1}
                      </span>
                      <div className="flex-1">
                        <p className="text-white font-medium">{item.label}</p>
                      </div>
                      <span className="text-indigo-400 font-bold">{item.value} <span className="text-xs text-slate-500 font-normal">sold</span></span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Staff Leaderboard - NEW */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <h3 className="text-lg font-bold text-white mb-6">Top Staff</h3>
                <div className="space-y-4">
                  {safeData.staffPerformance?.map((s, i) => (
                    <div key={i} className="flex items-center justify-between pb-3 border-b border-slate-800/50 last:border-0">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-xs">
                          {s.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-white text-sm font-medium">{s.name}</p>
                          <p className="text-xs text-slate-500">{s.orders} orders</p>
                        </div>
                      </div>
                      <span className="text-emerald-400 font-bold text-sm">₹{s.sales.toLocaleString()}</span>
                    </div>
                  ))}
                  {(!safeData.staffPerformance || safeData.staffPerformance.length === 0) && (
                    <p className="text-slate-500 text-center py-4">No active staff found</p>
                  )}
                </div>
              </div>

            </div>
          </>
        )}
      </div>
    </div>
  );
}

function SummaryCard({ title, value, change, changeLabel, icon, color }: {
  title: string;
  value: string;
  change?: number; // percentage
  changeLabel?: string; // explicit label override
  icon: string;
  color?: string;
}) {
  const isPositive = (change || 0) >= 0;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 hover:border-slate-700 transition-all">
      <div className="flex justify-between items-start mb-4">
        <span className="text-3xl p-3 bg-slate-800 rounded-xl">{icon}</span>
        {change !== undefined && !changeLabel && (
          <span className={`text-xs font-medium px-2 py-1 rounded-full ${isPositive ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
            }`}>
            {isPositive ? '+' : ''}{change}%
          </span>
        )}
        {changeLabel && (
          <span className="text-xs font-medium px-2 py-1 rounded-full bg-slate-800 text-slate-400">
            {changeLabel}
          </span>
        )}
      </div>
      <p className="text-slate-400 text-sm mb-1">{title}</p>
      <p className={`text-3xl font-bold ${color || 'text-white'}`}>{value}</p>
    </div>
  );
}
