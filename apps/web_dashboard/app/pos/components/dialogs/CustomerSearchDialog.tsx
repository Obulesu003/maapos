'use client';

import { useState, useEffect } from 'react';
import { getCustomers, saveCustomer, Customer } from '../../../lib/api';

interface CustomerSearchDialogProps {
  onSelect: (customer: Customer) => void;
  onClose: () => void;
}

export default function CustomerSearchDialog({ onSelect, onSkip, onClose }: { onSelect: (c: Customer) => void; onSkip?: () => void; onClose: () => void }) {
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
        alert('System Error: You are not logged into a valid Outlet. Please logout and login again.');
        setIsLoading(false);
        return;
      }

      if (!newCustomer.phone) {
        alert('Phone number is required');
        setIsLoading(false);
        return;
      }

      const customer = await saveCustomer({ ...newCustomer, outletId });
      onSelect(customer);
    } catch (error: any) {
      console.error('Failed to add customer:', error);
      alert('Failed to save customer: ' + (error.message || 'Unknown error'));
      setIsLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-white/10 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between bg-slate-900/50">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <span className="text-2xl">👤</span>
            {showAddForm ? 'Add Customer' : 'Select Customer'}
          </h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-all">
            ✕
          </button>
        </div>

        {!showAddForm ? (
          <>
            {/* Search Input */}
            <div className="p-4 space-y-3">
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
            <div className="max-h-[40vh] overflow-auto px-4 pb-2 space-y-2 scrollbar-thin scrollbar-thumb-white/10">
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
                      onClick={() => onSelect(customer)}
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

            {/* Footer Actions */}
            <div className="p-4 border-t border-white/10 grid grid-cols-2 gap-3 bg-slate-900/50">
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
          </>
        ) : (
          <>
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

            <div className="p-4 border-t border-white/10 flex gap-3 bg-slate-900/50">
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
          </>
        )}
      </div>
    </div>
  );
}
