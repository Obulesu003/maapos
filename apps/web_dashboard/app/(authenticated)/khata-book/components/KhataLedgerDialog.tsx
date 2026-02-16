'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabaseClient';

interface LedgerEntry {
  id: string;
  created_at: string;
  entry_type: 'borrow' | 'payment' | 'waiver';
  amount: number;
  balance_after: number;
  notes?: string;
}

interface KhataLedgerDialogProps {
  customerId: string;
  customerName: string;
  phone?: string;
  outstanding: number;
  onClose: () => void;
}

const typeBadge: Record<string, { label: string; bg: string; text: string }> = {
  borrow: { label: 'Borrow', bg: 'bg-red-500/20', text: 'text-red-400' },
  payment: { label: 'Payment', bg: 'bg-emerald-500/20', text: 'text-emerald-400' },
  waiver: { label: 'Waiver', bg: 'bg-amber-500/20', text: 'text-amber-400' },
};

export default function KhataLedgerDialog({
  customerId,
  customerName,
  phone,
  outstanding,
  onClose,
}: KhataLedgerDialogProps) {
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [creditInfo, setCreditInfo] = useState<{
    credit_limit: number;
    credit_enabled: boolean;
  } | null>(null);

  useEffect(() => {
    fetchLedger();
    fetchCreditInfo();
  }, [customerId]);

  async function fetchLedger() {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/khata?action=ledger&customer_id=${customerId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const json = await res.json();
      setEntries(json.data || []);
    } catch (err) {
      console.error('Failed to fetch ledger:', err);
    } finally {
      setLoading(false);
    }
  }

  async function fetchCreditInfo() {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/khata?action=customer-credit&customer_id=${customerId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const json = await res.json();
      setCreditInfo(json.data || null);
    } catch (err) {
      console.error('Failed to fetch credit info:', err);
    }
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

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 rounded-2xl w-full max-w-lg border border-white/10 shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-white/10">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-lg font-bold text-white">{customerName}</h2>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white transition-colors text-xl leading-none"
            >
              &times;
            </button>
          </div>
          {phone && <p className="text-slate-400 text-sm">{phone}</p>}
          <div className="flex items-center gap-4 mt-3">
            <div>
              <p className="text-xs text-slate-500">Outstanding</p>
              <p className="text-lg font-bold text-red-400">
                ₹{outstanding.toLocaleString('en-IN')}
              </p>
            </div>
            {creditInfo && (
              <div>
                <p className="text-xs text-slate-500">Credit Limit</p>
                <p className="text-lg font-bold text-indigo-400">
                  {creditInfo.credit_enabled
                    ? `₹${creditInfo.credit_limit.toLocaleString('en-IN')}`
                    : 'Disabled'}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Ledger entries */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
          {loading ? (
            <p className="text-slate-500 text-center py-8">Loading ledger...</p>
          ) : entries.length === 0 ? (
            <p className="text-slate-500 text-center py-8">
              No transactions found
            </p>
          ) : (
            entries.map((entry) => {
              const badge = typeBadge[entry.entry_type] || typeBadge.borrow;
              const isCredit = entry.entry_type === 'borrow';
              return (
                <div
                  key={entry.id}
                  className="bg-slate-800/50 border border-white/5 rounded-lg p-3 flex items-center justify-between gap-3"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${badge.bg} ${badge.text}`}
                      >
                        {badge.label}
                      </span>
                      <span className="text-xs text-slate-500">
                        {formatDate(entry.created_at)}
                      </span>
                    </div>
                    {entry.notes && (
                      <p className="text-xs text-slate-400 truncate">
                        {entry.notes}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`font-bold ${
                        isCredit ? 'text-red-400' : 'text-emerald-400'
                      }`}
                    >
                      {isCredit ? '+' : '-'}₹{entry.amount.toLocaleString('en-IN')}
                    </p>
                    <p className="text-xs text-slate-500">
                      Bal: ₹{entry.balance_after.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/10">
          <button
            onClick={onClose}
            className="w-full py-2.5 bg-slate-800 rounded-lg text-white font-medium hover:bg-slate-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
