'use client';

import { useState, useEffect } from 'react';
import { getCustomers, Customer } from '../../lib/api';

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  useEffect(() => {
    loadCustomers();
  }, []);

  async function loadCustomers() {
    try {
      setIsLoading(true);
      const data = await getCustomers();
      setCustomers(data);
    } catch (error) {
      console.error('Failed to load customers:', error);
      // Mock data
      setCustomers([
        { id: '1', name: 'John Doe', phone: '9876543210', email: 'john@example.com', loyaltyPoints: 250, totalOrders: 15, totalSpent: 8500 },
        { id: '2', name: 'Jane Smith', phone: '9876543211', email: 'jane@example.com', loyaltyPoints: 180, totalOrders: 8, totalSpent: 4200 },
        { id: '3', name: 'Mike Johnson', phone: '9876543212', loyaltyPoints: 420, totalOrders: 25, totalSpent: 15000 },
        { id: '4', name: 'Sarah Wilson', phone: '9876543213', email: 'sarah@example.com', loyaltyPoints: 90, totalOrders: 5, totalSpent: 2100 },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  const filteredCustomers = customers.filter(c => {
    return !searchQuery || 
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.phone.includes(searchQuery) ||
      c.email?.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const totalCustomers = customers.length;
  const totalLoyaltyPoints = customers.reduce((sum, c) => sum + c.loyaltyPoints, 0);
  const totalRevenue = customers.reduce((sum, c) => sum + c.totalSpent, 0);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  return (
    <div className="p-6 min-h-screen bg-slate-950">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Customer List</h1>
          <p className="text-slate-400 mt-1">{totalCustomers} registered customers</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-slate-500 text-sm">Total Customers</p>
          <p className="text-2xl font-bold text-white">{totalCustomers}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-slate-500 text-sm">Total Loyalty Points</p>
          <p className="text-2xl font-bold text-indigo-400">{totalLoyaltyPoints.toLocaleString()}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-slate-500 text-sm">Total Revenue</p>
          <p className="text-2xl font-bold text-emerald-400">₹{totalRevenue.toLocaleString()}</p>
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
            {filteredCustomers.map(customer => (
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
                    onClick={() => setSelectedCustomer(customer)}
                    className="px-3 py-1 bg-slate-800 rounded text-white text-sm hover:bg-slate-700"
                  >
                    View Details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredCustomers.length === 0 && (
          <div className="p-8 text-center text-slate-500">
            No customers found
          </div>
        )}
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
