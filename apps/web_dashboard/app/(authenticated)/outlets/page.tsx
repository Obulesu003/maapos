'use client';

import { useState } from 'react';

// Mock multi-outlet data
const mockOutlets = [
  { id: 'o1', name: 'Maa Restaurant - Andheri', city: 'Mumbai' },
  { id: 'o2', name: 'Maa Restaurant - Bandra', city: 'Mumbai' },
  { id: 'o3', name: 'Maa Restaurant - Pune', city: 'Pune' },
];

const mockOutletData = {
  'o1': { revenue: 125000, orders: 234, avgOrder: 534, topItem: 'Butter Chicken', growth: 12 },
  'o2': { revenue: 98000, orders: 189, avgOrder: 518, topItem: 'Pizza Margherita', growth: -3 },
  'o3': { revenue: 76000, orders: 145, avgOrder: 524, topItem: 'Paneer Tikka', growth: 8 },
};

type OutletId = keyof typeof mockOutletData;

export default function OutletsPage() {
  const [selectedOutlet, setSelectedOutlet] = useState<string>('all');
  const [dateRange, setDateRange] = useState('today');

  const totalRevenue = Object.values(mockOutletData).reduce((sum, o) => sum + o.revenue, 0);
  const totalOrders = Object.values(mockOutletData).reduce((sum, o) => sum + o.orders, 0);
  const avgOrderValue = totalRevenue / totalOrders;

  return (
    <div className="min-h-screen bg-slate-900 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">Multi-Outlet Analytics</h1>
            <p className="text-slate-400">Cross-outlet performance comparison</p>
          </div>
          <div className="flex gap-3">
            {['today', 'week', 'month'].map(period => (
              <button
                key={period}
                onClick={() => setDateRange(period)}
                className={`px-4 py-2 rounded-lg capitalize ${
                  dateRange === period ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {period}
              </button>
            ))}
          </div>
        </div>

        {/* Consolidated Summary */}
        <div className="grid grid-cols-4 gap-6 mb-8">
          <SummaryCard 
            title="Total Revenue" 
            value={`₹${totalRevenue.toLocaleString()}`}
            subtitle="All Outlets"
            color="green"
          />
          <SummaryCard 
            title="Total Orders" 
            value={totalOrders.toString()}
            subtitle="Combined"
            color="blue"
          />
          <SummaryCard 
            title="Avg Order Value" 
            value={`₹${avgOrderValue.toFixed(0)}`}
            subtitle="Across outlets"
            color="purple"
          />
          <SummaryCard 
            title="Best Performer" 
            value="Andheri"
            subtitle="+12% growth"
            color="amber"
          />
        </div>

        {/* Outlet Comparison Table */}
        <div className="bg-slate-800 rounded-xl p-6 mb-8">
          <h3 className="text-white font-semibold mb-4">Outlet Comparison</h3>
          <table className="w-full">
            <thead>
              <tr className="text-slate-400 text-sm border-b border-slate-700">
                <th className="text-left py-3">Outlet</th>
                <th className="text-left py-3">Revenue</th>
                <th className="text-left py-3">Orders</th>
                <th className="text-left py-3">Avg Order</th>
                <th className="text-left py-3">Top Item</th>
                <th className="text-left py-3">Growth</th>
              </tr>
            </thead>
            <tbody>
              {mockOutlets.map(outlet => {
                const data = mockOutletData[outlet.id as OutletId];
                return (
                  <tr key={outlet.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                    <td className="py-4">
                      <div>
                        <p className="text-white font-medium">{outlet.name}</p>
                        <p className="text-slate-500 text-sm">{outlet.city}</p>
                      </div>
                    </td>
                    <td className="py-4 text-green-400 font-semibold">₹{data.revenue.toLocaleString()}</td>
                    <td className="py-4 text-slate-300">{data.orders}</td>
                    <td className="py-4 text-slate-300">₹{data.avgOrder}</td>
                    <td className="py-4 text-slate-300">{data.topItem}</td>
                    <td className="py-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        data.growth >= 0 
                          ? 'bg-green-500/20 text-green-400' 
                          : 'bg-red-500/20 text-red-400'
                      }`}>
                        {data.growth >= 0 ? '+' : ''}{data.growth}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Revenue by Outlet - Bar Comparison */}
        <div className="grid grid-cols-2 gap-6">
          <div className="bg-slate-800 rounded-xl p-6">
            <h3 className="text-white font-semibold mb-4">Revenue Distribution</h3>
            {mockOutlets.map(outlet => {
              const data = mockOutletData[outlet.id as OutletId];
              const percentage = (data.revenue / totalRevenue) * 100;
              return (
                <div key={outlet.id} className="mb-4">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-300">{outlet.name.split(' - ')[1]}</span>
                    <span className="text-green-400">₹{data.revenue.toLocaleString()}</span>
                  </div>
                  <div className="h-3 bg-slate-700 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-slate-800 rounded-xl p-6">
            <h3 className="text-white font-semibold mb-4">Performance Ranking</h3>
            {mockOutlets
              .map(outlet => ({ ...outlet, ...mockOutletData[outlet.id as OutletId] }))
              .sort((a, b) => b.revenue - a.revenue)
              .map((outlet, index) => (
                <div key={outlet.id} className="flex items-center gap-4 py-3 border-b border-slate-700/50 last:border-0">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold ${
                    index === 0 ? 'bg-amber-500 text-black' :
                    index === 1 ? 'bg-slate-400 text-black' :
                    'bg-amber-700 text-white'
                  }`}>
                    {index + 1}
                  </div>
                  <div className="flex-1">
                    <p className="text-white font-medium">{outlet.name.split(' - ')[1]}</p>
                    <p className="text-slate-500 text-sm">{outlet.orders} orders</p>
                  </div>
                  <span className={`font-semibold ${outlet.growth >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {outlet.growth >= 0 ? '↑' : '↓'} {Math.abs(outlet.growth)}%
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ title, value, subtitle, color }: { 
  title: string; 
  value: string; 
  subtitle: string;
  color: 'green' | 'blue' | 'purple' | 'amber';
}) {
  const colors = {
    green: 'text-green-400',
    blue: 'text-blue-400',
    purple: 'text-purple-400',
    amber: 'text-amber-400',
  };

  return (
    <div className="bg-slate-800 rounded-xl p-6">
      <p className="text-slate-400 text-sm mb-1">{title}</p>
      <p className={`text-3xl font-bold ${colors[color]} mb-1`}>{value}</p>
      <p className="text-slate-500 text-sm">{subtitle}</p>
    </div>
  );
}
