'use client';

import { useState, useMemo } from 'react';

export interface KhataCustomer {
  customer_id: string;
  customer_name: string;
  phone?: string;
  outstanding_balance: number;
  last_borrow_date?: string;
  last_payment_date?: string;
  credit_limit?: number;
  credit_enabled?: boolean;
  is_active?: boolean;
}

interface KhataCustomerListProps {
  customers: KhataCustomer[];
  loading?: boolean;
  onSelectCustomer: (customer: KhataCustomer) => void;
  onRecordPayment: (customer: KhataCustomer) => void;
  onSetLimit: (customer: KhataCustomer) => void;
  onSendReminder: (customer: KhataCustomer) => void;
}

export default function KhataCustomerList({
  customers,
  loading = false,
  onSelectCustomer,
  onRecordPayment,
  onSetLimit,
  onSendReminder,
}: KhataCustomerListProps) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    const list = q
      ? customers.filter(
          (c) =>
            c.customer_name?.toLowerCase().includes(q) ||
            c.phone?.toLowerCase().includes(q)
        )
      : customers;

    return [...list].sort((a, b) => b.outstanding_balance - a.outstanding_balance);
  }, [customers, search]);

  function formatDate(d?: string) {
    if (!d) return '-';
    return new Date(d).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: '2-digit',
    });
  }

  if (loading) {
    return (
      <div className="bg-slate-800/50 border border-white/5 rounded-xl p-8 text-center">
        <p className="text-slate-400">Loading customers...</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-800/50 border border-white/5 rounded-xl overflow-hidden">
      {/* Search */}
      <div className="p-4 border-b border-white/5">
        <input
          type="text"
          placeholder="Search by name or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-white text-sm placeholder-slate-500 focus:ring-2 focus:ring-indigo-500 outline-none"
        />
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="p-8 text-center">
          <p className="text-slate-500 text-sm">No customers found</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5">
                <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">
                  Customer
                </th>
                <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">
                  Phone
                </th>
                <th className="text-right text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">
                  Outstanding
                </th>
                <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3 hidden md:table-cell">
                  Last Borrow
                </th>
                <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3 hidden md:table-cell">
                  Last Payment
                </th>
                <th className="text-right text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr
                  key={c.customer_id}
                  onClick={() => onSelectCustomer(c)}
                  className="border-b border-white/5 hover:bg-slate-700/30 cursor-pointer transition-colors"
                >
                  <td className="px-4 py-3 text-white font-medium">
                    {c.customer_name}
                  </td>
                  <td className="px-4 py-3 text-slate-400">
                    {c.phone || '-'}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-bold ${
                      c.outstanding_balance > 0 ? 'text-red-400' : 'text-emerald-400'
                    }`}
                  >
                    ₹{c.outstanding_balance.toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3 text-slate-400 hidden md:table-cell">
                    {formatDate(c.last_borrow_date)}
                  </td>
                  <td className="px-4 py-3 text-slate-400 hidden md:table-cell">
                    {formatDate(c.last_payment_date)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onRecordPayment(c);
                        }}
                        className="px-2 py-1 text-xs bg-emerald-600/20 text-emerald-400 rounded-md hover:bg-emerald-600/30 transition-colors"
                        title="Record Payment"
                      >
                        Pay
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSetLimit(c);
                        }}
                        className="px-2 py-1 text-xs bg-indigo-600/20 text-indigo-400 rounded-md hover:bg-indigo-600/30 transition-colors"
                        title="Set Credit Limit"
                      >
                        Limit
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSendReminder(c);
                        }}
                        className="px-2 py-1 text-xs bg-amber-600/20 text-amber-400 rounded-md hover:bg-amber-600/30 transition-colors"
                        title="Send Reminder"
                      >
                        Remind
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
