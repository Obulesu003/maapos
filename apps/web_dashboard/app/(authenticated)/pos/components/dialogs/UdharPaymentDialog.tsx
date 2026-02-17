'use client';

import { useState, useEffect } from 'react';

interface UdharPaymentDialogProps {
  customerId: string;
  customerName: string;
  outstanding: number;
  onClose: () => void;
  onSuccess: () => void;
}

type PaymentMethod = 'cash' | 'upi' | 'card';

export default function UdharPaymentDialog({
  customerId,
  customerName,
  outstanding,
  onClose,
  onSuccess,
}: UdharPaymentDialogProps) {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [currentOutstanding, setCurrentOutstanding] = useState(outstanding);
  const [refreshing, setRefreshing] = useState(true);

  useEffect(() => {
    async function refreshBalance() {
      try {
        const token = localStorage.getItem('maa_token');
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/khata?action=customer-credit&customer_id=${customerId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
            },
          }
        );
        const json = await res.json();
        if (json.data?.outstanding_balance != null) {
          setCurrentOutstanding(json.data.outstanding_balance);
        }
      } catch {
        // Fall back to prop value
      } finally {
        setRefreshing(false);
      }
    }
    refreshBalance();
  }, [customerId]);

  const numAmount = parseFloat(amount) || 0;

  const quickPercents = [
    { label: '25%', value: Math.round(currentOutstanding * 0.25) },
    { label: '50%', value: Math.round(currentOutstanding * 0.5) },
    { label: '75%', value: Math.round(currentOutstanding * 0.75) },
    { label: '100%', value: currentOutstanding },
  ];

  const methods: { id: PaymentMethod; label: string; icon: string }[] = [
    { id: 'cash', label: 'Cash', icon: '💵' },
    { id: 'upi', label: 'UPI', icon: '📱' },
    { id: 'card', label: 'Card', icon: '💳' },
  ];

  async function handleSubmit() {
    setError('');
    if (numAmount <= 0) {
      setError('Amount must be greater than 0');
      return;
    }
    if (numAmount > currentOutstanding) {
      setError('Amount cannot exceed outstanding balance');
      return;
    }

    setSubmitting(true);
    try {
      const token = localStorage.getItem('maa_token');
      const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/khata`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            apikey: anonKey,
          },
          body: JSON.stringify({
            action: 'record-payment',
            customer_id: customerId,
            amount: numAmount,
            payment_method: method,
            notes: notes.trim() || undefined,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.message || json.error || 'Failed to record payment');
        return;
      }
      onSuccess();
    } catch (err) {
      console.error('Record payment error:', err);
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[60] p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-white/10 shadow-2xl max-h-[90vh] overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
        {/* Header */}
        <div className="p-4 border-b border-white/10">
          <h2 className="text-lg font-bold text-white">Collect Udhar Payment</h2>
          <p className="text-slate-400 text-sm mt-1">{customerName}</p>
          <p className="text-rose-400 font-bold mt-1">
            Outstanding: {refreshing ? '...' : `₹${currentOutstanding.toLocaleString('en-IN')}`}
          </p>
        </div>

        <div className="p-4 space-y-4">
          {/* Amount */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">
              Payment Amount
            </label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Enter amount"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-3 text-white text-lg focus:ring-2 focus:ring-indigo-500 outline-none"
              autoFocus
              min={1}
              max={currentOutstanding}
            />
          </div>

          {/* Quick amount buttons */}
          <div className="flex gap-2">
            {quickPercents.map((qp) => (
              <button
                key={qp.label}
                onClick={() => setAmount(qp.value.toString())}
                className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  numAmount === qp.value
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                }`}
              >
                {qp.label}
              </button>
            ))}
          </div>

          {/* Payment Method */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">
              Payment Method
            </label>
            <div className="grid grid-cols-3 gap-3">
              {methods.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMethod(m.id)}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1 transition-all ${
                    method === m.id
                      ? 'bg-indigo-600/20 border-indigo-500 shadow-[0_0_15px_rgba(0,0,0,0.3)]'
                      : 'bg-slate-800 border-white/5 hover:bg-slate-700 hover:border-white/10'
                  }`}
                >
                  <span className="text-2xl">{m.icon}</span>
                  <span
                    className={`font-bold text-sm ${
                      method === m.id ? 'text-white' : 'text-slate-400'
                    }`}
                  >
                    {m.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">
              Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add a note..."
              rows={2}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-2.5 text-white text-sm placeholder-slate-500 focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
            />
          </div>

          {/* Error */}
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-center">
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="p-4 border-t border-slate-800 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-3 bg-slate-800 rounded-lg text-white font-medium hover:bg-slate-700 transition-colors"
            disabled={submitting}
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting || numAmount <= 0 || numAmount > currentOutstanding}
            className="flex-1 py-3 bg-emerald-600 rounded-lg text-white font-medium hover:bg-emerald-500 disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Processing...' : `Collect ₹${numAmount.toLocaleString('en-IN')}`}
          </button>
        </div>
      </div>
    </div>
  );
}
