'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { getCustomers, getCustomersPaged, Customer, Page } from '../../../lib/api';
import { Pagination } from '../../../components/Pagination';
import { calculateCustomerMetrics } from './analyticsHelper';

const PAGE_SIZE = 30;

export default function CustomersPage() {
  const router = useRouter();
  // All customers for metrics cards
  const [allCustomers, setAllCustomers] = useState<Customer[]>([]);
  // Paginated slice for the list
  const [customersPage, setCustomersPage] = useState<Page<Customer> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [custPage, setCustPage] = useState(1);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  // Load all customers once for metrics — not affected by pagination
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
    } catch (error) {
      console.error('Failed to load customers:', error);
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

  const metrics = useMemo(() => calculateCustomerMetrics(allCustomers), [allCustomers]);

  if (isLoading && !customersPage) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  const displayedCustomers = customersPage?.items ?? [];

  return (
    <div className="p-6 min-h-screen bg-slate-950">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Customer Insights</h1>
          <p className="text-slate-400 mt-1">CRM Dashboard</p>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 mb-6">
        {/* Metrics Grid */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className="text-slate-500 text-sm">Total Revenue</p>
            <p className="text-2xl font-bold text-emerald-400">₹{metrics.totalRevenue.toLocaleString()}</p>
            <div className="h-1 w-full bg-slate-800 mt-2 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500" style={{ width: '100%' }}></div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className="text-slate-500 text-sm">Avg Order Value (AOV)</p>
            <p className="text-2xl font-bold text-indigo-400">₹{Math.round(metrics.aov).toLocaleString()}</p>
            <p className="text-xs text-slate-400 mt-1">Per visit average</p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className="text-slate-500 text-sm">Retention Rate</p>
            <p className="text-2xl font-bold text-blue-400">{Math.round(metrics.retentionRate)}%</p>
            <div className="h-1 w-full bg-slate-800 mt-2 rounded-full overflow-hidden">
              <div className="h-full bg-blue-500" style={{ width: `${metrics.retentionRate}%` }}></div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className="text-slate-500 text-sm">Churn Risk (30d+)</p>
            <p className="text-2xl font-bold text-orange-400">{metrics.churnRisk}</p>
            <p className="text-xs text-slate-400 mt-1">Customers inactive</p>
          </div>
        </div>

        {/* Top Spenders Sidebar */}
        <div className="w-full lg:w-80 bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col">
          <h3 className="text-white font-bold mb-3 flex items-center gap-2">
            <span>🏆</span> Top Spenders
          </h3>
          <div className="space-y-3 flex-1 overflow-y-auto max-h-[160px] custom-scrollbar">
            {metrics.topSpenders.map((c, i) => (
              <div key={c.id} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className={`w-5 h-5 flex items-center justify-center rounded-full text-xs font-bold ${i === 0 ? 'bg-yellow-500/20 text-yellow-500' : 'bg-slate-800 text-slate-400'}`}>
                    {i + 1}
                  </span>
                  <span className="text-slate-300 truncate max-w-[120px]">{c.name}</span>
                </div>
                <span className="text-emerald-400 font-medium">₹{c.totalSpent.toLocaleString()}</span>
              </div>
            ))}
            {metrics.topSpenders.length === 0 && <p className="text-slate-500 text-xs">No data yet</p>}
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="mb-6">
        <input
          type="text"
          placeholder="Search by name, phone, or email..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-white"
        />
      </div>

      {/* Customer Table */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-slate-400">Loading...</div>
        ) : (
          <table className="w-full">
            <thead className="bg-slate-800">
              <tr>
                <th className="text-left p-4 text-slate-400 font-medium">Customer</th>
                <th className="text-left p-4 text-slate-400 font-medium">Phone</th>
                <th className="text-left p-4 text-slate-400 font-medium">Email</th>
                <th className="text-left p-4 text-slate-400 font-medium">Orders</th>
                <th className="text-left p-4 text-slate-400 font-medium">Total Spent</th>
                <th className="text-left p-4 text-slate-400 font-medium">Loyalty Points</th>
                <th className="text-left p-4 text-slate-400 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {displayedCustomers.map(customer => (
                <tr key={customer.id} className="border-t border-slate-800 hover:bg-slate-800/50">
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center">
                        <span className="font-bold text-indigo-400">
                          {customer.name.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <span className="text-white font-medium">{customer.name}</span>
                    </div>
                  </td>
                  <td className="p-4 text-slate-400">{customer.phone}</td>
                  <td className="p-4 text-slate-400">{customer.email || '-'}</td>
                  <td className="p-4 text-white">{customer.totalOrders}</td>
                  <td className="p-4 text-emerald-400 font-medium">₹{customer.totalSpent.toLocaleString()}</td>
                  <td className="p-4">
                    <span className="px-2 py-1 bg-indigo-500/20 text-indigo-400 rounded text-sm font-medium">
                      {customer.loyaltyPoints} pts
                    </span>
                  </td>
                  <td className="p-4">
                    <button
                      onClick={() => router.push(`/crm/customers/${customer.id}`)}
                      className="px-3 py-1 bg-slate-800 rounded text-white text-sm hover:bg-slate-700"
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {!isLoading && displayedCustomers.length === 0 && (
          <div className="p-8 text-center text-slate-500">
            No customers found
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

      {/* Customer Details Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-slate-800">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Customer Details</h2>
              <button onClick={() => setSelectedCustomer(null)} className="text-slate-500 hover:text-white">✕</button>
            </div>
            <div className="p-6">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center">
                  <span className="text-2xl font-bold text-indigo-400">
                    {selectedCustomer.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <p className="text-xl font-bold text-white">{selectedCustomer.name}</p>
                  <p className="text-slate-400">{selectedCustomer.phone}</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between p-3 bg-slate-800 rounded-lg">
                  <span className="text-slate-400">Email</span>
                  <span className="text-white">{selectedCustomer.email || 'Not provided'}</span>
                </div>
                <div className="flex justify-between p-3 bg-slate-800 rounded-lg">
                  <span className="text-slate-400">Total Orders</span>
                  <span className="text-white">{selectedCustomer.totalOrders}</span>
                </div>
                <div className="flex justify-between p-3 bg-slate-800 rounded-lg">
                  <span className="text-slate-400">Total Spent</span>
                  <span className="text-emerald-400 font-bold">₹{selectedCustomer.totalSpent.toLocaleString()}</span>
                </div>
                <div className="flex justify-between p-3 bg-indigo-500/20 rounded-lg">
                  <span className="text-indigo-300">Loyalty Points</span>
                  <span className="text-indigo-400 font-bold">{selectedCustomer.loyaltyPoints} pts</span>
                </div>
              </div>
            </div>
            <div className="p-4 border-t border-slate-800">
              <button
                onClick={() => setSelectedCustomer(null)}
                className="w-full py-2 bg-slate-800 rounded-lg text-white"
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
