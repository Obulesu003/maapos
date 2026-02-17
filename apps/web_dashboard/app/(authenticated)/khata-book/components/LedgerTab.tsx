'use client';

import { useEffect, useState, useCallback } from 'react';
import { type KhataCustomer } from './KhataCustomerList';
import RecordPaymentDialog from './RecordPaymentDialog';
import { fetchPaginatedLedger, type KhataLedgerEntry } from '../khata-api';

type EntryType = 'borrow' | 'payment' | 'waiver' | 'adjustment';

interface Filters {
  type: EntryType | 'all';
  fromDate: string;
  toDate: string;
  customerId: string;
}

const PAGE_SIZE = 20;

const typeBadge: Record<string, { label: string; bg: string; text: string }> = {
  borrow: { label: 'Borrow', bg: 'bg-red-500/20', text: 'text-red-400' },
  payment: { label: 'Payment', bg: 'bg-emerald-500/20', text: 'text-emerald-400' },
  waiver: { label: 'Waiver', bg: 'bg-orange-500/20', text: 'text-orange-400' },
  adjustment: { label: 'Adjustment', bg: 'bg-blue-500/20', text: 'text-blue-400' },
};

const typeOptions: { id: EntryType | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'borrow', label: 'Borrow' },
  { id: 'payment', label: 'Payment' },
  { id: 'waiver', label: 'Waiver' },
  { id: 'adjustment', label: 'Adjustment' },
];

interface LedgerTabProps {
  outletId: string;
  customers: KhataCustomer[];
  initialCustomerId?: string;
}

export default function LedgerTab({
  outletId,
  customers,
  initialCustomerId,
}: LedgerTabProps) {
  const [entries, setEntries] = useState<KhataLedgerEntry[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<Filters>({
    type: 'all',
    fromDate: '',
    toDate: '',
    customerId: initialCustomerId || '',
  });

  // Payment dialog
  const [paymentCustomer, setPaymentCustomer] = useState<KhataCustomer | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);

  const filteredCustomerOptions = customers.filter((c) => {
    const q = customerSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      c.customer_name?.toLowerCase().includes(q) ||
      c.phone?.toLowerCase().includes(q)
    );
  });

  const loadEntries = useCallback(
    async (newOffset: number, append: boolean) => {
      if (!outletId) return;
      setLoading(true);
      try {
        const result = await fetchPaginatedLedger(outletId, {
          customerId: filters.customerId || undefined,
          type: filters.type === 'all' ? undefined : filters.type,
          dateFrom: filters.fromDate || undefined,
          dateTo: filters.toDate || undefined,
          offset: newOffset,
          limit: PAGE_SIZE,
        });

        if (append) {
          setEntries((prev) => [...prev, ...result.entries]);
        } else {
          setEntries(result.entries);
        }
        setTotalCount(result.totalCount);
      } catch (err) {
        console.error('Failed to fetch ledger:', err);
      } finally {
        setLoading(false);
      }
    },
    [outletId, filters]
  );

  // Initial load and filter changes
  useEffect(() => {
    setOffset(0);
    loadEntries(0, false);
  }, [loadEntries]);

  function handleLoadMore() {
    const newOffset = offset + PAGE_SIZE;
    setOffset(newOffset);
    loadEntries(newOffset, true);
  }

  function updateFilter<K extends keyof Filters>(key: K, value: Filters[K]) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function formatDate(d: string) {
    return new Date(d).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function selectedCustomerName(): string {
    if (!filters.customerId) return '';
    const c = customers.find((c) => c.customer_id === filters.customerId);
    return c?.customer_name || '';
  }

  function handleRecordPayment() {
    if (filters.customerId) {
      const c = customers.find((c) => c.customer_id === filters.customerId);
      if (c) {
        setPaymentCustomer(c);
        return;
      }
    }
    // If no customer selected, prompt to select one
    alert('Please select a customer from the filter first');
  }

  return (
    <>
      <div className="bg-slate-800/50 border border-white/5 rounded-xl overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-white/5 flex items-center justify-between">
          <h3 className="text-white font-semibold">Ledger Entries</h3>
          <button
            onClick={handleRecordPayment}
            className="px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-emerald-500 transition-colors"
          >
            Record Payment
          </button>
        </div>

        {/* Filters */}
        <div className="p-4 border-b border-white/5 space-y-3">
          {/* Type pills */}
          <div className="flex gap-1.5 flex-wrap">
            {typeOptions.map((t) => (
              <button
                key={t.id}
                onClick={() => updateFilter('type', t.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                  filters.type === t.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-700 text-slate-400 hover:bg-slate-600 hover:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex gap-3 flex-wrap">
            {/* Date range */}
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500">From</label>
              <input
                type="date"
                value={filters.fromDate}
                onChange={(e) => updateFilter('fromDate', e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500">To</label>
              <input
                type="date"
                value={filters.toDate}
                onChange={(e) => updateFilter('toDate', e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            {/* Customer select */}
            <div className="relative flex-1 min-w-[200px]">
              <input
                type="text"
                placeholder={filters.customerId ? selectedCustomerName() : 'All customers...'}
                value={customerSearch}
                onChange={(e) => {
                  setCustomerSearch(e.target.value);
                  setShowCustomerDropdown(true);
                }}
                onFocus={() => setShowCustomerDropdown(true)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white text-sm placeholder-slate-500 focus:ring-2 focus:ring-indigo-500 outline-none"
              />
              {filters.customerId && (
                <button
                  onClick={() => {
                    updateFilter('customerId', '');
                    setCustomerSearch('');
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-sm"
                >
                  &times;
                </button>
              )}
              {showCustomerDropdown && (
                <div className="absolute z-10 mt-1 w-full bg-slate-800 border border-slate-700 rounded-lg shadow-xl max-h-48 overflow-y-auto">
                  <button
                    onClick={() => {
                      updateFilter('customerId', '');
                      setCustomerSearch('');
                      setShowCustomerDropdown(false);
                    }}
                    className="w-full text-left px-3 py-2 text-sm text-slate-400 hover:bg-slate-700 transition-colors"
                  >
                    All Customers
                  </button>
                  {filteredCustomerOptions.map((c) => (
                    <button
                      key={c.customer_id}
                      onClick={() => {
                        updateFilter('customerId', c.customer_id);
                        setCustomerSearch('');
                        setShowCustomerDropdown(false);
                      }}
                      className="w-full text-left px-3 py-2 text-sm text-white hover:bg-slate-700 transition-colors"
                    >
                      {c.customer_name}
                      {c.phone && (
                        <span className="text-slate-500 ml-2 text-xs">{c.phone}</span>
                      )}
                    </button>
                  ))}
                  {filteredCustomerOptions.length === 0 && (
                    <p className="px-3 py-2 text-sm text-slate-500">No customers found</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Table */}
        {loading && entries.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-slate-500 text-sm">Loading ledger entries...</p>
          </div>
        ) : entries.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-slate-500 text-sm">No entries found</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/5">
                    <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">
                      Date
                    </th>
                    <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">
                      Customer
                    </th>
                    <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">
                      Type
                    </th>
                    <th className="text-right text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">
                      Amount
                    </th>
                    <th className="text-right text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3 hidden md:table-cell">
                      Balance After
                    </th>
                    <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3 hidden lg:table-cell">
                      Method
                    </th>
                    <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3 hidden lg:table-cell">
                      Notes
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => {
                    const badge = typeBadge[entry.type] || typeBadge.borrow;
                    const isDebit = entry.type === 'borrow';
                    return (
                      <tr
                        key={entry.id}
                        className="border-b border-white/5 hover:bg-slate-700/30 transition-colors"
                      >
                        <td className="px-4 py-3 text-slate-300 text-xs whitespace-nowrap">
                          {formatDate(entry.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-white font-medium">
                          {entry.customerName || '-'}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full font-medium ${badge.bg} ${badge.text}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-bold ${
                            isDebit ? 'text-red-400' : 'text-emerald-400'
                          }`}
                        >
                          {isDebit ? '+' : '-'}{'\u20B9'}{entry.amount.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-400 hidden md:table-cell">
                          {'\u20B9'}{entry.balanceAfter.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3 text-slate-400 hidden lg:table-cell">
                          {entry.paymentMethod || '-'}
                        </td>
                        <td className="px-4 py-3 text-slate-500 text-xs hidden lg:table-cell truncate max-w-[200px]">
                          {entry.notes || '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination footer */}
            <div className="p-4 border-t border-white/5 flex items-center justify-between">
              <p className="text-sm text-slate-500">
                Showing {entries.length} of {totalCount} entries
              </p>
              {entries.length < totalCount && (
                <button
                  onClick={handleLoadMore}
                  disabled={loading}
                  className="px-4 py-2 bg-slate-700 text-white text-sm font-medium rounded-lg hover:bg-slate-600 disabled:opacity-50 transition-colors"
                >
                  {loading ? 'Loading...' : 'Load More'}
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {/* Click outside to close dropdown */}
      {showCustomerDropdown && (
        <div
          className="fixed inset-0 z-0"
          onClick={() => setShowCustomerDropdown(false)}
        />
      )}

      {/* Payment Dialog */}
      {paymentCustomer && (
        <RecordPaymentDialog
          customerId={paymentCustomer.customer_id}
          customerName={paymentCustomer.customer_name}
          outstanding={paymentCustomer.outstanding_balance}
          onClose={() => setPaymentCustomer(null)}
          onSuccess={() => {
            setPaymentCustomer(null);
            setOffset(0);
            loadEntries(0, false);
          }}
        />
      )}
    </>
  );
}
