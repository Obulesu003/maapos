'use client';

import { useState } from 'react';

interface DiscountDialogProps {
  onApply: (type: 'percentage' | 'fixed', value: number) => void;
  onClose: () => void;
  currentDiscount: { type: 'percentage' | 'fixed'; value: number } | null;
}

export default function DiscountDialog({ onApply, onClose, currentDiscount }: DiscountDialogProps) {
  const [type, setType] = useState<'percentage' | 'fixed'>(currentDiscount?.type || 'percentage');
  const [value, setValue] = useState(currentDiscount?.value?.toString() || '');

  function handleApply() {
    const numValue = parseFloat(value);
    if (isNaN(numValue) || numValue <= 0) return;
    if (type === 'percentage' && numValue > 100) return;
    onApply(type, numValue);
  }

  function handleQuickSelect(percentage: number) {
    setType('percentage');
    setValue(percentage.toString());
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 rounded-2xl w-full max-w-sm border border-slate-800 shadow-xl">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Apply Discount</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-white">
            ✕
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Discount Type Toggle */}
          <div className="flex bg-slate-800 rounded-lg p-1">
            <button
              onClick={() => setType('percentage')}
              className={`flex-1 py-2 rounded-md text-sm font-medium transition-all ${
                type === 'percentage'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Percentage (%)
            </button>
            <button
              onClick={() => setType('fixed')}
              className={`flex-1 py-2 rounded-md text-sm font-medium transition-all ${
                type === 'fixed'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Fixed (₹)
            </button>
          </div>

          {/* Quick Percentage Buttons */}
          {type === 'percentage' && (
            <div className="grid grid-cols-4 gap-2">
              {[5, 10, 15, 20].map(pct => (
                <button
                  key={pct}
                  onClick={() => handleQuickSelect(pct)}
                  className={`py-2 rounded-lg text-sm font-medium transition-all ${
                    value === pct.toString()
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          )}

          {/* Value Input */}
          <div>
            <label className="block text-sm text-slate-400 mb-1">
              {type === 'percentage' ? 'Discount Percentage' : 'Discount Amount'}
            </label>
            <div className="relative">
              <input
                type="number"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={type === 'percentage' ? 'Enter %' : 'Enter amount'}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-white text-lg pr-10"
                min="0"
                max={type === 'percentage' ? '100' : undefined}
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500">
                {type === 'percentage' ? '%' : '₹'}
              </span>
            </div>
          </div>

          {currentDiscount && (
            <button
              onClick={() => onApply('percentage', 0)}
              className="w-full py-2 text-red-400 hover:text-red-300 text-sm"
            >
              Remove Discount
            </button>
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
            onClick={handleApply}
            disabled={!value || parseFloat(value) <= 0}
            className="flex-1 py-3 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500 disabled:opacity-50 transition-colors"
          >
            Apply Discount
          </button>
        </div>
      </div>
    </div>
  );
}
