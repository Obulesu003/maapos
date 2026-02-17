'use client';

import { useState, useMemo } from 'react';
import { type KhataCustomer } from './KhataCustomerList';
import RecordPaymentDialog from './RecordPaymentDialog';
import CreditLimitDialog from './CreditLimitDialog';
import WaiverDialog from './WaiverDialog';
import AddEditCustomerDialog from './AddEditCustomerDialog';
import { sendReminder, setCreditLimit as apiSetCreditLimit } from '../khata-api';

type SortField = 'name' | 'outstanding' | 'credit_limit';

interface CustomersTabProps {
  customers: KhataCustomer[];
  outletId: string;
  onRefresh: () => void;
}

export default function CustomersTab({
  customers,
  outletId,
  onRefresh,
}: CustomersTabProps) {
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<SortField>('outstanding');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Dialog state
  const [paymentCustomer, setPaymentCustomer] = useState<KhataCustomer | null>(null);
  const [creditCustomer, setCreditCustomer] = useState<KhataCustomer | null>(null);
  const [waiverCustomer, setWaiverCustomer] = useState<KhataCustomer | null>(null);
  const [editCustomer, setEditCustomer] = useState<KhataCustomer | null | undefined>(undefined);
  // undefined = closed, null = add mode, KhataCustomer = edit mode

  const [reminderLoading, setReminderLoading] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    let list = q
      ? customers.filter(
          (c) =>
            c.customer_name?.toLowerCase().includes(q) ||
            c.phone?.toLowerCase().includes(q)
        )
      : [...customers];

    list.sort((a, b) => {
      switch (sortField) {
        case 'name':
          return (a.customer_name || '').localeCompare(b.customer_name || '');
        case 'outstanding':
          return b.outstanding_balance - a.outstanding_balance;
        case 'credit_limit':
          return (b.credit_limit ?? 0) - (a.credit_limit ?? 0);
        default:
          return 0;
      }
    });

    return list;
  }, [customers, search, sortField]);

  const allSelected = filtered.length > 0 && filtered.every((c) => selectedIds.has(c.customer_id));

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((c) => c.customer_id)));
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSendReminder(customer: KhataCustomer) {
    setReminderLoading(customer.customer_id);
    try {
      await sendReminder(outletId, customer.customer_id);
      alert(`Reminder sent to ${customer.customer_name}`);
    } catch (err: any) {
      alert(err?.message || 'Failed to send reminder');
    } finally {
      setReminderLoading(null);
    }
  }

  async function handleBulkCreditToggle(enable: boolean) {
    if (selectedIds.size === 0) return;

    let successCount = 0;
    for (const cid of selectedIds) {
      try {
        const customer = customers.find((c) => c.customer_id === cid);
        await apiSetCreditLimit(outletId, cid, customer?.credit_limit ?? 0, enable);
        successCount++;
      } catch {
        // continue with others
      }
    }
    alert(`Credit ${enable ? 'enabled' : 'disabled'} for ${successCount} customer(s)`);
    setSelectedIds(new Set());
    onRefresh();
  }

  function availableCredit(c: KhataCustomer): number {
    return (c.credit_limit ?? 0) - c.outstanding_balance;
  }

  function SortButton({ field, label }: { field: SortField; label: string }) {
    return (
      <button
        onClick={() => setSortField(field)}
        className={`text-xs font-medium uppercase tracking-wider ${
          sortField === field ? 'text-indigo-400' : 'text-slate-400 hover:text-slate-300'
        }`}
      >
        {label} {sortField === field && '\u25BC'}
      </button>
    );
  }

  return (
    <>
      <div className="bg-slate-800/50 border border-white/5 rounded-xl overflow-hidden">
        {/* Header with Search + Add */}
        <div className="p-4 border-b border-white/5 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            placeholder="Search by name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-white text-sm placeholder-slate-500 focus:ring-2 focus:ring-indigo-500 outline-none"
          />
          <button
            onClick={() => setEditCustomer(null)}
            className="px-4 py-2.5 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-500 transition-colors whitespace-nowrap"
          >
            + Add Customer
          </button>
        </div>

        {/* Bulk actions */}
        {selectedIds.size > 0 && (
          <div className="px-4 py-2 bg-slate-800 border-b border-white/5 flex items-center gap-3">
            <span className="text-sm text-slate-400">
              {selectedIds.size} selected
            </span>
            <button
              onClick={() => handleBulkCreditToggle(true)}
              className="px-3 py-1 text-xs bg-emerald-600/20 text-emerald-400 rounded-md hover:bg-emerald-600/30 transition-colors"
            >
              Enable Credit
            </button>
            <button
              onClick={() => handleBulkCreditToggle(false)}
              className="px-3 py-1 text-xs bg-red-600/20 text-red-400 rounded-md hover:bg-red-600/30 transition-colors"
            >
              Disable Credit
            </button>
          </div>
        )}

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
                  <th className="px-4 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="rounded border-slate-600 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
                    />
                  </th>
                  <th className="px-4 py-3 text-left">
                    <SortButton field="name" label="Name" />
                  </th>
                  <th className="px-4 py-3 text-left text-slate-400 text-xs font-medium uppercase tracking-wider hidden sm:table-cell">
                    Phone
                  </th>
                  <th className="px-4 py-3 text-right">
                    <SortButton field="outstanding" label="Outstanding" />
                  </th>
                  <th className="px-4 py-3 text-right hidden md:table-cell">
                    <SortButton field="credit_limit" label="Credit Limit" />
                  </th>
                  <th className="px-4 py-3 text-right text-slate-400 text-xs font-medium uppercase tracking-wider hidden lg:table-cell">
                    Available
                  </th>
                  <th className="px-4 py-3 text-center text-slate-400 text-xs font-medium uppercase tracking-wider hidden md:table-cell">
                    Credit
                  </th>
                  <th className="px-4 py-3 text-right text-slate-400 text-xs font-medium uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => {
                  const avail = availableCredit(c);
                  return (
                    <tr
                      key={c.customer_id}
                      className="border-b border-white/5 hover:bg-slate-700/30 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(c.customer_id)}
                          onChange={() => toggleSelect(c.customer_id)}
                          className="rounded border-slate-600 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => setCreditCustomer(c)}
                          className="text-white font-medium hover:text-indigo-400 transition-colors text-left"
                        >
                          {c.customer_name}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-slate-400 hidden sm:table-cell">
                        {c.phone || '-'}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold ${
                          c.outstanding_balance > 0 ? 'text-red-400' : 'text-emerald-400'
                        }`}
                      >
                        {'\u20B9'}{c.outstanding_balance.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-300 hidden md:table-cell">
                        {c.credit_limit != null
                          ? `\u20B9${c.credit_limit.toLocaleString('en-IN')}`
                          : '-'}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-medium hidden lg:table-cell ${
                          avail >= 0 ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {c.credit_limit != null
                          ? `\u20B9${avail.toLocaleString('en-IN')}`
                          : '-'}
                      </td>
                      <td className="px-4 py-3 text-center hidden md:table-cell">
                        {c.credit_enabled ? (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-medium">
                            On
                          </span>
                        ) : (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-600/30 text-slate-500 font-medium">
                            Off
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1 flex-wrap">
                          <button
                            onClick={() => setPaymentCustomer(c)}
                            className="px-2 py-1 text-xs bg-emerald-600/20 text-emerald-400 rounded-md hover:bg-emerald-600/30 transition-colors"
                            title="Record Payment"
                          >
                            Pay
                          </button>
                          <button
                            onClick={() => setWaiverCustomer(c)}
                            className="px-2 py-1 text-xs bg-orange-600/20 text-orange-400 rounded-md hover:bg-orange-600/30 transition-colors"
                            title="Waive Amount"
                          >
                            Waive
                          </button>
                          <button
                            onClick={() => setCreditCustomer(c)}
                            className="px-2 py-1 text-xs bg-indigo-600/20 text-indigo-400 rounded-md hover:bg-indigo-600/30 transition-colors"
                            title="Edit Credit Limit"
                          >
                            Limit
                          </button>
                          <button
                            onClick={() => handleSendReminder(c)}
                            disabled={reminderLoading === c.customer_id}
                            className="px-2 py-1 text-xs bg-amber-600/20 text-amber-400 rounded-md hover:bg-amber-600/30 transition-colors disabled:opacity-50"
                            title="Send Reminder"
                          >
                            {reminderLoading === c.customer_id ? '...' : 'Remind'}
                          </button>
                          <button
                            onClick={() => setEditCustomer(c)}
                            className="px-2 py-1 text-xs bg-slate-600/20 text-slate-300 rounded-md hover:bg-slate-600/30 transition-colors"
                            title="Edit Customer"
                          >
                            Edit
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Dialogs */}
      {paymentCustomer && (
        <RecordPaymentDialog
          customerId={paymentCustomer.customer_id}
          customerName={paymentCustomer.customer_name}
          outstanding={paymentCustomer.outstanding_balance}
          onClose={() => setPaymentCustomer(null)}
          onSuccess={() => {
            setPaymentCustomer(null);
            onRefresh();
          }}
        />
      )}

      {creditCustomer && (
        <CreditLimitDialog
          customer={creditCustomer}
          outletId={outletId}
          onClose={() => setCreditCustomer(null)}
          onSaved={() => {
            setCreditCustomer(null);
            onRefresh();
          }}
        />
      )}

      {waiverCustomer && (
        <WaiverDialog
          customer={waiverCustomer}
          outletId={outletId}
          onClose={() => setWaiverCustomer(null)}
          onSaved={() => {
            setWaiverCustomer(null);
            onRefresh();
          }}
        />
      )}

      {editCustomer !== undefined && (
        <AddEditCustomerDialog
          customer={editCustomer}
          outletId={outletId}
          onClose={() => setEditCustomer(undefined)}
          onSaved={() => {
            setEditCustomer(undefined);
            onRefresh();
          }}
        />
      )}
    </>
  );
}
