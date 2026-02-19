'use client';

import { useState, useEffect } from 'react';
import { getCustomers, saveCustomer, Customer, getCustomerStats, CustomerStats } from '../../../../lib/api';
import { useToastActions } from '../../../../lib/toast-context';
import { motion, AnimatePresence } from 'framer-motion';

interface CustomerSearchDialogProps {
  onSelect: (customer: Customer) => void;
  onClose: () => void;
}

export default function CustomerSearchDialog({ onSelect, onSkip, onClose }: { onSelect: (c: Customer) => void; onSkip?: () => void; onClose: () => void }) {
  const { error: showError } = useToastActions();
  const [searchQuery, setSearchQuery] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', email: '' });

  useEffect(() => {
    if (searchQuery.length >= 3) {
      searchCustomers();
    }
  }, [searchQuery]);

  // Auto-switch to Add Form if search looks like a new phone number? 
  // Maybe just provide a "Create [Number]" button.

  async function searchCustomers() {
    try {
      setIsLoading(true);
      const results = await getCustomers(searchQuery);
      setCustomers(results);
    } catch (error) {
      console.error('Failed to search customers:', error);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleAddCustomer() {
    if (!newCustomer.name || !newCustomer.phone) return;

    try {
      setIsLoading(true);

      // Get outletId from session
      let outletId = '';
      try {
        const userStr = localStorage.getItem('maa_user');
        if (userStr) {
          const user = JSON.parse(userStr);
          outletId = user.outletId;
        }
      } catch (e) {
        console.error('Error parsing user for outletId', e);
      }

      if (!outletId) {
        showError('You are not logged into a valid Outlet. Please logout and login again.');
        setIsLoading(false);
        return;
      }

      if (!newCustomer.phone) {
        showError('Phone number is required');
        setIsLoading(false);
        return;
      }

      const customer = await saveCustomer({ ...newCustomer, outletId });
      onSelect(customer);
    } catch (error: any) {
      console.error('Failed to add customer:', error);
      showError('Failed to save customer: ' + (error.message || 'Unknown error'));
      setIsLoading(false);
    }
  }

  // New Profile View State
  const [selectedProfile, setSelectedProfile] = useState<Customer | null>(null);
  const [profileStats, setProfileStats] = useState<CustomerStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  // Fetch stats when profile is selected
  useEffect(() => {
    if (selectedProfile) {
      fetchStats(selectedProfile.id);
    }
  }, [selectedProfile]);

  async function fetchStats(customerId: string) {
    setLoadingStats(true);
    try {
      const stats = await getCustomerStats(customerId);
      setProfileStats(stats);
    } catch (e) {
      console.error("Failed to load stats", e);
    } finally {
      setLoadingStats(false);
    }
  }

  // Check user role to hide stats
  const [isStaff, setIsStaff] = useState(false);
  useEffect(() => {
    try {
      const userStr = localStorage.getItem('maa_user');
      if (userStr) {
        const user = JSON.parse(userStr);
        // Hide sensitive stats for staff roles (waiters can view)
        if (user.role === 'staff' || user.role === 'cashier') {
          setIsStaff(true);
        }
      }
    } catch (e) {
      console.error('Error checking user role', e);
    }
  }, []);

  // Handle Selection Final Confirmation
  const confirmSelection = () => {
    if (selectedProfile) {
      onSelect(selectedProfile);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-white/10 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between bg-slate-900/50 flex-none">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <span className="text-2xl">👤</span>
            {selectedProfile ? 'Customer Profile' : (showAddForm ? 'Add Customer' : 'Select Customer')}
          </h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-all">
            ✕
          </button>
        </div>

        {/* PROFILE VIEW MODE */}
        {selectedProfile ? (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* 1. Customer Header */}
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-xl font-bold text-white">{selectedProfile.name}</h3>
                <p className="text-slate-400 font-medium">{selectedProfile.phone}</p>
              </div>
              <div className="text-right">
                <span className="bg-emerald-500/20 text-emerald-400 text-sm font-bold px-3 py-1 rounded-full border border-emerald-500/30">
                  {selectedProfile.loyaltyPoints} pts
                </span>
                {profileStats?.lastVisit && (
                  <p className="text-xs text-slate-500 mt-1">
                    Last: {new Date(profileStats.lastVisit).toLocaleDateString()}
                  </p>
                )}
              </div>
            </div>

            {loadingStats ? (
              <div className="py-10 text-center text-slate-500 flex flex-col items-center gap-2">
                <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                Loading insights...
              </div>
            ) : !profileStats ? (
              <div className="py-8 text-center text-slate-500">
                <p className="text-sm">No insights data available</p>
              </div>
            ) : (
              <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">

                {/* Staff View - Hide Analytics */}
                {isStaff ? (
                  <div className="py-8 text-center bg-white/5 rounded-xl border border-white/5">
                    <p className="text-slate-400 text-sm">Customer analytics hidden for staff</p>
                  </div>
                ) : (
                  <>
                    {/* 2. Key Stats Grid */}
                    <div className="grid grid-cols-4 gap-2">
                      <div className="bg-white/5 rounded-xl p-3 border border-white/5 text-center">
                        <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Total</p>
                        <p className="text-xl font-bold text-white">{profileStats.totalVisits}</p>
                        <p className="text-[10px] text-emerald-400">+{profileStats.visitsThisMonth} Mo.</p>
                      </div>
                      <div className="bg-white/5 rounded-xl p-3 border border-white/5 text-center">
                        <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Avg Bill</p>
                        <p className="text-xl font-bold text-white">₹{Math.round(profileStats.averageBill)}</p>
                      </div>
                      <div className="col-span-2 bg-white/5 rounded-xl p-3 border border-white/5 flex flex-col justify-between">
                        <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider mb-1">Weekly Pattern</p>
                        <div className="flex items-end justify-between h-8 gap-1">
                          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => {
                            const count = profileStats.visitsByDay[day] || 0;
                            const max = Math.max(...Object.values(profileStats.visitsByDay), 1);
                            const height = Math.max((count / max) * 100, 10); // Min 10% height
                            return (
                              <div key={day} className="flex flex-col items-center gap-1 flex-1">
                                <div
                                  className={`w-full rounded-t-sm ${count > 0 ? 'bg-indigo-500' : 'bg-white/10'}`}
                                  style={{ height: `${height}%` }}
                                />
                                <span className="text-[8px] text-slate-500 uppercase">{day.charAt(0)}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* 2b. Timings & Insights */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-white/5 rounded-xl p-3 border border-white/5">
                        <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider mb-2">Busy Hours</p>
                        <div className="flex flex-wrap gap-1.5">
                          {Object.entries(profileStats.visitsByHour)
                            .sort(([, a], [, b]) => b - a)
                            .slice(0, 3)
                            .map(([hour, count]) => (
                              <span key={hour} className="text-xs bg-slate-800 text-indigo-300 px-2 py-1 rounded-md border border-white/5">
                                {hour} <span className="text-slate-500 text-[10px]">({count})</span>
                              </span>
                            ))}
                          {Object.keys(profileStats.visitsByHour).length === 0 && <span className="text-xs text-slate-500">No data yet</span>}
                        </div>
                      </div>
                      <div className="bg-white/5 rounded-xl p-3 border border-white/5 flex items-center justify-between">
                        <div>
                          <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Preferred Time</p>
                          <p className="text-lg font-bold text-white">{profileStats.preferredTime}</p>
                        </div>
                        <div className="text-2xl">
                          {profileStats.preferredTime === 'Morning' ? '🌅' : profileStats.preferredTime === 'Afternoon' ? '☀️' : '🌙'}
                        </div>
                      </div>
                    </div>

                    {/* 3. Recent Transactions Table */}
                    <div className="bg-slate-950/50 rounded-xl border border-white/5 overflow-hidden">
                      <div className="px-3 py-2 border-b border-white/5 bg-white/5 flex justify-between items-center">
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Recent Orders</h4>
                      </div>
                      {profileStats.recentOrders.length > 0 ? (
                        <table className="w-full text-left text-sm">
                          <thead className="text-xs text-slate-500 border-b border-white/5">
                            <tr>
                              <th className="px-3 py-2 font-medium">Inv #</th>
                              <th className="px-3 py-2 font-medium">Date</th>
                              <th className="px-3 py-2 font-medium">Method</th>
                              <th className="px-3 py-2 font-medium text-right">Amt</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {profileStats.recentOrders.map(order => (
                              <tr key={order.id} className="hover:bg-white/5 transition-colors">
                                <td className="px-3 py-2 text-indigo-300 font-mono text-xs">#{order.orderNumber}</td>
                                <td className="px-3 py-2 text-slate-400 text-xs">{order.date}</td>
                                <td className="px-3 py-2 text-slate-300 text-xs capitalize">{order.paymentMethod}</td>
                                <td className="px-3 py-2 text-white font-medium text-right">₹{order.total}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      ) : (
                        <div className="p-4 text-center text-xs text-slate-500">No recent orders found</div>
                      )}
                    </div>
                  </>
                )}

              </div>
            )}
          </div>
        ) : !showAddForm ? (
          <>
            {/* Search Input */}
            <div className="p-4 space-y-3 flex-none">
              <div className="relative z-10">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">🔍</span>
                <input
                  type="text"
                  placeholder="Search by name or phone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-950 border border-white/10 rounded-xl pl-11 pr-4 py-4 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-lg"
                  autoFocus
                />
              </div>

              {/* Quick Create Helper */}
              {searchQuery.length > 0 && customers.length === 0 && !isLoading && (
                <button
                  onClick={() => {
                    setNewCustomer({ ...newCustomer, phone: /^\d+$/.test(searchQuery) ? searchQuery : '', name: !/^\d+$/.test(searchQuery) ? searchQuery : '' });
                    setShowAddForm(true);
                  }}
                  className="w-full p-3 bg-indigo-500/10 border border-indigo-500/30 rounded-xl text-indigo-300 flex items-center justify-center gap-2 hover:bg-indigo-500/20 transition-all font-medium"
                >
                  <span>⚡</span> Quick Create "{searchQuery}"
                </button>
              )}
            </div>

            {/* Results */}
            <div className="flex-1 overflow-auto px-4 pb-2 space-y-2 scrollbar-thin scrollbar-thumb-white/10">
              {isLoading ? (
                <div className="text-center py-8 text-slate-500 flex flex-col items-center gap-3">
                  <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                  Searching...
                </div>
              ) : customers.length > 0 ? (
                <>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Recent / Found</p>
                  {customers.map(customer => (
                    <button
                      key={customer.id}
                      onClick={() => setSelectedProfile(customer)} // Open Profile View instead of selecting immediately
                      className="w-full p-4 bg-white/5 border border-white/5 rounded-xl text-left hover:bg-white/10 hover:border-indigo-500/30 hover:shadow-lg hover:shadow-indigo-500/10 transition-all group"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-bold text-white text-lg group-hover:text-indigo-400 transition-colors">{customer.name}</p>
                          <p className="text-sm text-slate-400 flex items-center gap-1">
                            <span>📞</span> {customer.phone}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="bg-emerald-500/10 text-emerald-400 text-xs font-bold px-2 py-1 rounded-full border border-emerald-500/20">
                            {customer.loyaltyPoints} pts
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </>
              ) : searchQuery.length < 3 && (
                <div className="text-center py-12 text-slate-600">
                  <p className="text-4xl mb-3 opacity-20">👥</p>
                  <p>Type name or number to search</p>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto">
            {/* Add Customer Form */}
            <div className="p-4 space-y-4 animate-in slide-in-from-right-4 duration-300">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1.5">Full Name <span className="text-red-400">*</span></label>
                  <input
                    type="text"
                    value={newCustomer.name}
                    onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                    placeholder="e.g. Rahul Kumar"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1.5">Phone Number <span className="text-red-400">*</span></label>
                  <input
                    type="tel"
                    value={newCustomer.phone}
                    onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                    placeholder="e.g. 9876543210"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1.5">Email (Optional)</label>
                  <input
                    type="email"
                    value={newCustomer.email}
                    onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                    placeholder="e.g. rahul@example.com"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Dynamic Footer */}
        <div className="p-4 border-t border-white/10 bg-slate-900/50 flex-none">
          {selectedProfile ? (
            <div className="flex gap-3">
              <button
                onClick={() => setSelectedProfile(null)}
                className="flex-1 py-3.5 bg-slate-800 rounded-xl text-white font-medium hover:bg-slate-700 transition-colors"
              >
                Back
              </button>
              <button
                onClick={confirmSelection}
                className="flex-1 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 rounded-xl text-white font-bold hover:from-emerald-500 hover:to-teal-500 shadow-lg shadow-emerald-500/20"
              >
                Select Customer
              </button>
            </div>
          ) : showAddForm ? (
            <div className="flex gap-3">
              <button
                onClick={() => setShowAddForm(false)}
                className="flex-1 py-3.5 bg-slate-800 rounded-xl text-white font-medium hover:bg-slate-700 transition-colors"
              >
                Back
              </button>
              <button
                onClick={handleAddCustomer}
                disabled={!newCustomer.name || !newCustomer.phone || isLoading}
                className="flex-1 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 rounded-xl text-white font-bold hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-emerald-500/20"
              >
                {isLoading ? 'Saving...' : 'Save & Select'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {onSkip && (
                <button
                  onClick={onSkip}
                  className="py-3.5 bg-slate-800 rounded-xl text-slate-400 font-medium hover:bg-slate-700 hover:text-white transition-all border border-transparent hover:border-slate-600"
                >
                  Skip & Continue
                </button>
              )}
              <button
                onClick={() => setShowAddForm(true)}
                className={`${onSkip ? '' : 'col-span-2'} py-3.5 bg-indigo-600 rounded-xl text-white font-medium hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-600/20`}
              >
                + Add New Customer
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
