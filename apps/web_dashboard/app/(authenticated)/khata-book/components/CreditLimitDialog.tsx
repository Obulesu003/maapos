'use client';

import { useState } from 'react';
import { type KhataCustomer } from './KhataCustomerList';
import { setCreditLimit } from '../khata-api';

interface CreditLimitDialogProps {
  customer: KhataCustomer;
  outletId: string;
  onClose: () => void;
  onSaved: () => void;
}

export default function CreditLimitDialog({
  customer,
  outletId,
  onClose,
  onSaved,
}: CreditLimitDialogProps) {
  const [limit, setLimit] = useState(
    customer.credit_limit != null ? customer.credit_limit.toString() : '5000'
  );
  const [creditEnabled, setCreditEnabled] = useState(customer.credit_enabled ?? false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const numLimit = parseFloat(limit) || 0;
  const availableAfter = numLimit - customer.outstanding_balance;

  async function handleSave() {
    setError('');
    if (numLimit < 0) {
      setError('Credit limit cannot be negative');
      return;
    }

    setSubmitting(true);
    try {
      await setCreditLimit(outletId, customer.customer_id, numLimit, creditEnabled);
      onSaved();
    } catch (err: any) {
      setError(err?.message || 'Failed to update credit limit');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-white/10 shadow-2xl">
        {/* Header */}
        <div className="p-4 border-b border-white/10">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-lg font-bold text-white">Credit Limit</h2>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white transition-colors text-xl leading-none"
            >
              &times;
            </button>
          </div>
          <p className="text-slate-400 text-sm">{customer.customer_name}</p>
          <p className="text-rose-400 font-bold mt-1 text-sm">
            Outstanding: {'\u20B9'}{customer.outstanding_balance.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="p-4 space-y-4">
          {/* Credit Limit Input */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">
              Credit Limit
            </label>
            <input
              type="number"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              placeholder="Enter credit limit"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-3 text-white text-lg focus:ring-2 focus:ring-indigo-500 outline-none"
              autoFocus
              min={0}
            />
          </div>

          {/* Credit Enabled Toggle */}
          <div className="flex items-center justify-between">
            <label className="text-sm text-slate-300">Credit Enabled</label>
            <button
              type="button"
              onClick={() => setCreditEnabled(!creditEnabled)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                creditEnabled ? 'bg-indigo-600' : 'bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                  creditEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Available Credit Preview */}
          <div className="bg-slate-800/50 border border-white/5 rounded-lg p-3">
            <p className="text-xs text-slate-500 mb-1">Available Credit After Change</p>
            <p
              className={`text-lg font-bold ${
                availableAfter >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {'\u20B9'}{availableAfter.toLocaleString('en-IN')}
            </p>
          </div>

          {/* Warning */}
          {numLimit < customer.outstanding_balance && numLimit > 0 && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
              <p className="text-sm text-amber-400">
                New limit is less than the current outstanding balance. The customer will be over-limit.
              </p>
            </div>
          )}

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
            onClick={handleSave}
            disabled={submitting}
            className="flex-1 py-3 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500 disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
