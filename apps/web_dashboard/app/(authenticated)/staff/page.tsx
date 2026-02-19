'use client';

import { useState, useEffect } from 'react';

// Mock staff data (Removed)
import * as api from '../../lib/api';
import { StaffPerformance } from '../../lib/api';

export default function StaffPage() {
  const [staffList, setStaffList] = useState<StaffPerformance[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'revenue' | 'orders' | 'rating'>('revenue');
  const [dateRange, setDateRange] = useState<'today' | 'week' | 'month'>('today');

  useEffect(() => {
    const fetchStaff = async () => {
      setLoading(true);
      try {
        const data = await api.getStaffPerformance(dateRange);
        setStaffList(data);
      } catch (err) {
        console.error('Failed to fetch staff:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchStaff();
  }, [dateRange]);

  const sortedStaff = [...staffList].sort((a, b) => {
    if (sortBy === 'revenue') return b.revenue - a.revenue;
    if (sortBy === 'orders') return b.orders - a.orders;
    return b.rating - a.rating;
  });

  const totalRevenue = staffList.reduce((sum, s) => sum + s.revenue, 0);
  const totalOrders = staffList.reduce((sum, s) => sum + s.orders, 0);
  const totalTips = staffList.reduce((sum, s) => sum + s.tips, 0);
  const activeStaffCount = staffList.filter(s => s.isOnShift).length;

  return (
    <div className="min-h-screen bg-slate-900 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">Staff Performance</h1>
            <p className="text-slate-400">Sales and service metrics by staff member</p>
          </div>
          <div className="flex gap-3">
            {(['today', 'week', 'month'] as const).map(period => (
              <button
                key={period}
                onClick={() => setDateRange(period)}
                className={`px-4 py-2 rounded-lg capitalize ${dateRange === period ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
              >
                {period}
              </button>
            ))}
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-4 gap-6 mb-8">
          <SummaryCard title="Total Revenue" value={`₹${totalRevenue.toLocaleString()}`} color="green" />
          <SummaryCard title="Total Orders" value={totalOrders.toString()} color="blue" />
          <SummaryCard title="Total Tips" value={`₹${totalTips.toLocaleString()}`} color="amber" />
          <SummaryCard title="Active Staff" value={activeStaffCount.toString()} color="purple" />
        </div>

        {/* Sort Controls */}
        <div className="flex gap-2 mb-4">
          <span className="text-slate-400 text-sm py-2">Sort by:</span>
          {['revenue', 'orders', 'rating'].map(s => (
            <button
              key={s}
              onClick={() => setSortBy(s as any)}
              className={`px-3 py-1 rounded text-sm capitalize ${sortBy === s ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'
                }`}
            >
              {s}
            </button>
          ))}
        </div>

        {/* Staff Performance Table */}
        <div className="bg-slate-800 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Rank</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Staff</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Role</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Orders</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Revenue</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Avg Time</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Hrs Worked</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Rating</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="p-8 text-center text-slate-400">Loading metrics...</td></tr>
              ) : sortedStaff.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-slate-500">No staff data for this period</td></tr>
              ) : sortedStaff.map((staff, index) => (
                <tr key={staff.id} className="border-t border-slate-700 hover:bg-slate-750">
                  <td className="px-6 py-4">
                    <RankBadge rank={index + 1} />
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <div className="w-10 h-10 rounded-full bg-indigo-500 flex items-center justify-center text-white font-bold">
                          {staff.name[0]}
                        </div>
                        {staff.isOnShift && (
                          <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-slate-800 rounded-full" title="On Shift"></span>
                        )}
                      </div>
                      <span className="text-white font-medium">{staff.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-400">{staff.role}</td>
                  <td className="px-6 py-4 text-blue-400 font-semibold">{staff.orders}</td>
                  <td className="px-6 py-4 text-green-400 font-semibold">₹{staff.revenue.toLocaleString()}</td>
                  <td className="px-6 py-4 text-slate-300">{staff.avgTime}</td>
                  <td className="px-6 py-4 text-slate-300">{staff.hoursWorked}h</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1">
                      <span className="text-amber-400">⭐</span>
                      <span className="text-white">{staff.rating}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ title, value, color }: { title: string; value: string; color: string }) {
  return (
    <div className="bg-slate-800 rounded-xl p-6">
      <p className="text-slate-400 text-sm mb-1">{title}</p>
      <p className={`text-3xl font-bold text-${color}-400`}>{value}</p>
    </div>
  );
}

function RankBadge({ rank }: { rank: number }) {
  const colors = ['bg-amber-500', 'bg-slate-400', 'bg-amber-700'];
  const bgColor = rank <= 3 ? colors[rank - 1] : 'bg-slate-600';

  return (
    <div className={`w-8 h-8 rounded-full ${bgColor} flex items-center justify-center font-bold ${rank <= 3 ? 'text-black' : 'text-white'}`}>
      {rank}
    </div>
  );
}
