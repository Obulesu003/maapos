'use client';

import { useState } from 'react';
import { X, Heart } from 'lucide-react';

interface TipDialogProps {
  orderTotal: number;
  paymentId: string;
  onConfirm: (tipAmount: number) => void;
  onClose: () => void;
}

const TIP_PERCENTAGES = [5, 10, 15];

export default function TipDialog({ orderTotal, paymentId, onConfirm, onClose }: TipDialogProps) {
  const [selectedPercent, setSelectedPercent] = useState<number | null>(null);
  const [customAmount, setCustomAmount] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const tipAmount = selectedPercent !== null
    ? Math.round(orderTotal * selectedPercent) / 100
    : parseFloat(customAmount) || 0;

  function handlePercentClick(percent: number) {
    setSelectedPercent(percent);
    setCustomAmount('');
  }

  function handleCustomChange(value: string) {
    setCustomAmount(value);
    setSelectedPercent(null);
  }

  async function handleConfirm() {
    if (tipAmount <= 0) return;
    setIsSubmitting(true);
    try {
      onConfirm(tipAmount);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-slate-900 border border-white/10 rounded-2xl w-full max-w-sm mx-4 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-pink-400" />
            <h2 className="text-white font-semibold text-lg">Add Tip</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          <div className="text-center">
            <p className="text-slate-400 text-sm">Order Total</p>
            <p className="text-white text-2xl font-bold">₹{orderTotal.toFixed(2)}</p>
          </div>

          {/* Quick tip buttons */}
          <div className="grid grid-cols-3 gap-2">
            {TIP_PERCENTAGES.map((percent) => (
              <button
                key={percent}
                onClick={() => handlePercentClick(percent)}
                className={`py-3 rounded-xl text-center transition-all ${
                  selectedPercent === percent
                    ? 'bg-indigo-600 text-white ring-2 ring-indigo-400'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <div className="text-lg font-bold">{percent}%</div>
                <div className="text-xs opacity-70">₹{(Math.round(orderTotal * percent) / 100).toFixed(0)}</div>
              </button>
            ))}
          </div>

          {/* Custom amount */}
          <div>
            <label className="text-slate-400 text-xs mb-1 block">Custom Amount</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">₹</span>
              <input
                type="number"
                value={customAmount}
                onChange={(e) => handleCustomChange(e.target.value)}
                placeholder="Enter amount"
                className="w-full bg-slate-800 border border-white/10 rounded-xl px-3 py-2.5 pl-8 text-white placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                min="0"
                step="1"
              />
            </div>
          </div>

          {/* Tip summary */}
          {tipAmount > 0 && (
            <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-3 text-center">
              <p className="text-indigo-300 text-sm">Tip Amount</p>
              <p className="text-white text-xl font-bold">₹{tipAmount.toFixed(2)}</p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="p-4 border-t border-white/10 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors text-sm font-medium"
          >
            Skip
          </button>
          <button
            onClick={handleConfirm}
            disabled={tipAmount <= 0 || isSubmitting}
            className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white hover:bg-indigo-500 transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Adding...' : `Add ₹${tipAmount.toFixed(0)} Tip`}
          </button>
        </div>
      </div>
    </div>
  );
}
