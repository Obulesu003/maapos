'use client';

import { useState, useEffect } from 'react';
import { getCustomers, Customer } from '../lib/api';

export default function CRMPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTier, setSelectedTier] = useState<string>('all');

  useEffect(() => {
    async function loadData() {
      try {
        setIsLoading(true);
        const data = await getCustomers();
        setCustomers(data);
      } catch (e) {
        console.error('Failed to load customers', e);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  const filteredCustomers = customers.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.phone.includes(searchQuery);
    const matchesTier = selectedTier === 'all' || (c.tier && c.tier.toLowerCase() === selectedTier);
    return matchesSearch && matchesTier;
  });

  const totalCustomers = customers.length;
  const avgSpent = totalCustomers > 0 ? customers.reduce((sum, c) => sum + (c.totalSpent || 0), 0) / totalCustomers : 0;
  const totalPoints = customers.reduce((sum, c) => sum + (c.loyaltyPoints || 0), 0);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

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
          <SummaryCard title="Gold Members" value={customers.filter(c => c.tier === 'Gold').length.toString()} icon="🥇" />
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
                    <TierBadge tier={customer.tier || 'Bronze'} />
                  </td>
                  <td className="px-6 py-4 text-amber-400 font-semibold">{customer.loyaltyPoints}</td>
                  <td className="px-6 py-4 text-green-400">₹{(customer.totalSpent || 0).toLocaleString()}</td>
                  <td className="px-6 py-4 text-slate-300">{customer.totalOrders}</td>
                  <td className="px-6 py-4 text-slate-400">{customer.lastOrderDate ? new Date(customer.lastOrderDate).toLocaleDateString() : '-'}</td>
                  <td className="px-6 py-4">
                    <button className="text-indigo-400 hover:text-indigo-300">View</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {customers.length === 0 && (
            <div className="p-8 text-center text-slate-400">
              No customers found. Add a customer via POS first.
            </div>
          )}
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
