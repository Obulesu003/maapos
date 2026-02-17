'use client';

import { useState } from 'react';
import { type KhataCustomer } from './KhataCustomerList';
import { recordWaiver } from '../khata-api';

interface WaiverDialogProps {
  customer: KhataCustomer;
  outletId: string;
  onClose: () => void;
  onSaved: () => void;
}

export default function WaiverDialog({
  customer,
  outletId,
  onClose,
  onSaved,
}: WaiverDialogProps) {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const numAmount = parseFloat(amount) || 0;
  const outstanding = customer.outstanding_balance;

  const quickPercents = [
    { label: '25%', value: Math.round(outstanding * 0.25) },
    { label: '50%', value: Math.round(outstanding * 0.50) },
    { label: '75%', value: Math.round(outstanding * 0.75) },
    { label: '100%', value: outstanding },
  ];

  function handleProceed() {
    setError('');
    if (numAmount <= 0) {
      setError('Amount must be greater than 0');
      return;
    }
    if (numAmount > outstanding) {
      setError('Amount cannot exceed outstanding balance');
      return;
    }
    if (!reason.trim()) {
      setError('Reason is required');
      return;
    }
    setShowConfirm(true);
  }

  async function handleConfirm() {
    setSubmitting(true);
    setError('');
    try {
      await recordWaiver(outletId, customer.customer_id, numAmount, reason.trim());
      onSaved();
    } catch (err: any) {
      setShowConfirm(false);
      setError(err?.message || 'Failed to record waiver');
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
            <h2 className="text-lg font-bold text-white">Waive Amount</h2>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white transition-colors text-xl leading-none"
            >
              &times;
            </button>
          </div>
          <p className="text-slate-400 text-sm">{customer.customer_name}</p>
          <p className="text-rose-400 font-bold mt-1 text-sm">
            Outstanding: {'\u20B9'}{outstanding.toLocaleString('en-IN')}
          </p>
        </div>

        {showConfirm ? (
          /* Confirmation step */
          <div className="p-4 space-y-4">
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4 text-center">
              <p className="text-amber-400 font-medium mb-2">Confirm Waiver</p>
              <p className="text-white text-lg font-bold">
                Waive {'\u20B9'}{numAmount.toLocaleString('en-IN')} for {customer.customer_name}?
              </p>
              <p className="text-slate-400 text-sm mt-2">Reason: {reason}</p>
              <p className="text-slate-500 text-xs mt-1">This action cannot be undone.</p>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-center">
                <p className="text-sm text-red-400">{error}</p>
              </div>
            )}

            <div className="flex gap-2">
              <button
                onClick={() => setShowConfirm(false)}
                className="flex-1 py-3 bg-slate-800 rounded-lg text-white font-medium hover:bg-slate-700 transition-colors"
                disabled={submitting}
              >
                Back
              </button>
              <button
                onClick={handleConfirm}
                disabled={submitting}
                className="flex-1 py-3 bg-orange-600 rounded-lg text-white font-medium hover:bg-orange-500 disabled:opacity-50 transition-colors"
              >
                {submitting ? 'Processing...' : 'Confirm Waiver'}
              </button>
            </div>
          </div>
        ) : (
          /* Input step */
          <>
            <div className="p-4 space-y-4">
              {/* Amount */}
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">
                  Waiver Amount
                </label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Enter amount"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-3 text-white text-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  autoFocus
                  min={1}
                  max={outstanding}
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

              {/* Reason */}
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">
                  Reason (Required)
                </label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Enter reason for waiver..."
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
              >
                Cancel
              </button>
              <button
                onClick={handleProceed}
                disabled={numAmount <= 0 || numAmount > outstanding || !reason.trim()}
                className="flex-1 py-3 bg-orange-600 rounded-lg text-white font-medium hover:bg-orange-500 disabled:opacity-50 transition-colors"
              >
                Waive {'\u20B9'}{numAmount.toLocaleString('en-IN')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
