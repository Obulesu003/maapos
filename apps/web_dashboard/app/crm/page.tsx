'use client';

import { useState } from 'react';

// Mock customer data
const mockCustomers = [
  { id: 'c1', name: 'Rahul Kumar', phone: '9876543210', tier: 'Gold', points: 450, totalSpent: 12500, visits: 28, lastVisit: '2026-01-25' },
  { id: 'c2', name: 'Priya Sharma', phone: '9876543211', tier: 'Silver', points: 220, totalSpent: 8200, visits: 15, lastVisit: '2026-01-24' },
  { id: 'c3', name: 'Amit Patel', phone: '9876543212', tier: 'Bronze', points: 80, totalSpent: 3400, visits: 8, lastVisit: '2026-01-20' },
  { id: 'c4', name: 'Sneha Gupta', phone: '9876543213', tier: 'Gold', points: 680, totalSpent: 18900, visits: 42, lastVisit: '2026-01-26' },
  { id: 'c5', name: 'Vikram Singh', phone: '9876543214', tier: 'Bronze', points: 45, totalSpent: 1800, visits: 4, lastVisit: '2026-01-15' },
];

export default function CRMPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTier, setSelectedTier] = useState<string>('all');

  const filteredCustomers = mockCustomers.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          c.phone.includes(searchQuery);
    const matchesTier = selectedTier === 'all' || c.tier.toLowerCase() === selectedTier;
    return matchesSearch && matchesTier;
  });

  const totalCustomers = mockCustomers.length;
  const avgSpent = mockCustomers.reduce((sum, c) => sum + c.totalSpent, 0) / totalCustomers;
  const totalPoints = mockCustomers.reduce((sum, c) => sum + c.points, 0);

  return (
    <div className="min-h-screen bg-slate-900 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-white">Customer CRM</h1>
          <button className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">
            + Add Customer
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-4 gap-6 mb-8">
          <SummaryCard title="Total Customers" value={totalCustomers.toString()} icon="👥" />
          <SummaryCard title="Avg Spend" value={`₹${avgSpent.toFixed(0)}`} icon="💰" />
          <SummaryCard title="Points Issued" value={totalPoints.toLocaleString()} icon="⭐" />
          <SummaryCard title="Gold Members" value={mockCustomers.filter(c => c.tier === 'Gold').length.toString()} icon="🥇" />
        </div>

        {/* Filters */}
        <div className="flex gap-4 mb-6">
          <input
            type="text"
            placeholder="Search by name or phone..."
            className="flex-1 px-4 py-2 bg-slate-800 text-white rounded-lg border border-slate-700 focus:border-indigo-500 focus:outline-none"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <select
            className="px-4 py-2 bg-slate-800 text-white rounded-lg border border-slate-700"
            value={selectedTier}
            onChange={(e) => setSelectedTier(e.target.value)}
          >
            <option value="all">All Tiers</option>
            <option value="gold">Gold</option>
            <option value="silver">Silver</option>
            <option value="bronze">Bronze</option>
          </select>
        </div>

        {/* Customer Table */}
        <div className="bg-slate-800 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Customer</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Phone</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Tier</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Points</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Total Spent</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Visits</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Last Visit</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredCustomers.map((customer) => (
                <tr key={customer.id} className="border-t border-slate-700 hover:bg-slate-750">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-indigo-500 flex items-center justify-center text-white font-bold">
                        {customer.name[0]}
                      </div>
                      <span className="text-white font-medium">{customer.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-300">{customer.phone}</td>
                  <td className="px-6 py-4">
                    <TierBadge tier={customer.tier} />
                  </td>
                  <td className="px-6 py-4 text-amber-400 font-semibold">{customer.points}</td>
                  <td className="px-6 py-4 text-green-400">₹{customer.totalSpent.toLocaleString()}</td>
                  <td className="px-6 py-4 text-slate-300">{customer.visits}</td>
                  <td className="px-6 py-4 text-slate-400">{customer.lastVisit}</td>
                  <td className="px-6 py-4">
                    <button className="text-indigo-400 hover:text-indigo-300">View</button>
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

function SummaryCard({ title, value, icon }: { title: string; value: string; icon: string }) {
  return (
    <div className="bg-slate-800 rounded-xl p-6">
      <div className="flex justify-between items-start mb-4">
        <span className="text-2xl">{icon}</span>
      </div>
      <p className="text-slate-400 text-sm mb-1">{title}</p>
      <p className="text-3xl font-bold text-white">{value}</p>
    </div>
  );
}

function TierBadge({ tier }: { tier: string }) {
  const colors: Record<string, string> = {
    Gold: 'bg-amber-500/20 text-amber-400',
    Silver: 'bg-slate-400/20 text-slate-300',
    Bronze: 'bg-orange-600/20 text-orange-400',
  };

  return (
    <span className={`px-2 py-1 rounded-full text-xs font-medium ${colors[tier] || colors.Bronze}`}>
      {tier}
    </span>
  );
}
