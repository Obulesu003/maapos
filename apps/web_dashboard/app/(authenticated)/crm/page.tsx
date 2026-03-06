'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { getCustomers, getCustomersPaged, Customer, Page } from '../../lib/api';
import { Pagination } from '../../components/Pagination';

const PAGE_SIZE = 30;

export default function CRMPage() {
  const router = useRouter();
  // All customers for summary stats
  const [allCustomers, setAllCustomers] = useState<Customer[]>([]);
  // Paginated slice for the list
  const [customersPage, setCustomersPage] = useState<Page<Customer> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTier, setSelectedTier] = useState<string>('all');
  const [custPage, setCustPage] = useState(1);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  // Load all customers once for summary stats
  useEffect(() => {
    getCustomers()
      .then(setAllCustomers)
      .catch(() => setAllCustomers([]));
  }, []);

  const loadCustomersList = useCallback(async () => {
    try {
      setIsLoading(true);
      const result = await getCustomersPaged({
        query: searchQuery || undefined,
        page: custPage,
        pageSize: PAGE_SIZE,
      });
      setCustomersPage(result);
    } catch (e) {
      console.error('Failed to load customers', e);
      setCustomersPage(null);
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, custPage]);

  useEffect(() => {
    loadCustomersList();
  }, [loadCustomersList]);

  // Reset to page 1 when search changes
  useEffect(() => {
    setCustPage(1);
  }, [searchQuery]);

  // Client-side tier filter applied on the current page items
  const displayedCustomers = (customersPage?.items ?? []).filter(c => {
    return selectedTier === 'all' || (c.tier && c.tier.toLowerCase() === selectedTier);
  });

  // Summary stats from full customer list
  const totalCustomers = allCustomers.length;
  const avgSpent = totalCustomers > 0 ? allCustomers.reduce((sum, c) => sum + (c.totalSpent || 0), 0) / totalCustomers : 0;
  const totalPoints = allCustomers.reduce((sum, c) => sum + (c.loyaltyPoints || 0), 0);

  if (isLoading && !customersPage) {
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
          <SummaryCard title="Gold Members" value={allCustomers.filter(c => c.tier === 'Gold').length.toString()} icon="🥇" />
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
          {isLoading ? (
            <div className="p-8 text-center text-slate-400">Loading...</div>
          ) : (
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
                {displayedCustomers.map((customer) => (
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
                      <button
                        onClick={() => router.push(`/crm/customers/${customer.id}`)}
                        className="text-indigo-400 hover:text-indigo-300"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!isLoading && displayedCustomers.length === 0 && (
            <div className="p-8 text-center text-slate-400">
              No customers found. Add a customer via POS first.
            </div>
          )}

          <div className="px-4">
            <Pagination
              page={customersPage?.page ?? 1}
              totalPages={customersPage?.totalPages ?? 0}
              total={customersPage?.total ?? 0}
              pageSize={PAGE_SIZE}
              onPageChange={setCustPage}
            />
          </div>
        </div>
      </div>

      {/* Customer Details Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-2xl w-full max-w-md border border-slate-700 shadow-2xl">
            <div className="p-4 border-b border-slate-700 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Customer Details</h2>
              <button onClick={() => setSelectedCustomer(null)} className="text-slate-400 hover:text-white text-xl">✕</button>
            </div>
            <div className="p-6">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 rounded-full bg-slate-700 flex items-center justify-center">
                  <span className="text-2xl font-bold text-indigo-400">
                    {selectedCustomer.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <p className="text-xl font-bold text-white">{selectedCustomer.name}</p>
                  <p className="text-slate-400">{selectedCustomer.phone}</p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between p-3 bg-slate-700/50 rounded-lg">
                  <span className="text-slate-400">Tier</span>
                  <TierBadge tier={selectedCustomer.tier || 'Bronze'} />
                </div>
                <div className="flex justify-between p-3 bg-slate-700/50 rounded-lg">
                  <span className="text-slate-400">Loyalty Points</span>
                  <span className="text-amber-400 font-bold">{selectedCustomer.loyaltyPoints} pts</span>
                </div>
                <div className="flex justify-between p-3 bg-slate-700/50 rounded-lg">
                  <span className="text-slate-400">Total Spent</span>
                  <span className="text-green-400 font-bold">₹{(selectedCustomer.totalSpent || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between p-3 bg-slate-700/50 rounded-lg">
                  <span className="text-slate-400">Total Visits</span>
                  <span className="text-white">{(selectedCustomer as any).visitCount || selectedCustomer.totalOrders || 0}</span>
                </div>
                <div className="flex justify-between p-3 bg-slate-700/50 rounded-lg">
                  <span className="text-slate-400">Last Visit</span>
                  <span className="text-slate-300">{selectedCustomer.lastOrderDate ? new Date(selectedCustomer.lastOrderDate).toLocaleDateString() : '-'}</span>
                </div>
              </div>
            </div>
            <div className="p-4 border-t border-slate-700">
              <button
                onClick={() => setSelectedCustomer(null)}
                className="w-full py-2.5 bg-slate-700 rounded-lg text-white hover:bg-slate-600 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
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
