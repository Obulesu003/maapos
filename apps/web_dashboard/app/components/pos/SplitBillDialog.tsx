'use client';

import { useState } from 'react';
import { X, Users, DollarSign, LayoutGrid } from 'lucide-react';

interface OrderItem {
  id: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

interface SplitBillDialogProps {
  orderId: string;
  items: OrderItem[];
  total: number;
  onConfirm: (splitType: string, splits: any[]) => void;
  onClose: () => void;
}

type SplitType = 'equal' | 'by_item' | 'custom';

export default function SplitBillDialog({ orderId, items, total, onConfirm, onClose }: SplitBillDialogProps) {
  const [splitType, setSplitType] = useState<SplitType>('equal');
  const [splitCount, setSplitCount] = useState(2);
  const [itemAssignments, setItemAssignments] = useState<Record<string, number>>({});
  const [customAmounts, setCustomAmounts] = useState<number[]>([0, 0]);

  const equalAmount = total / splitCount;

  function handleEqualConfirm() {
    const splits = Array.from({ length: splitCount }, (_, i) => ({
      person: i + 1,
      amount: Math.round(equalAmount * 100) / 100,
    }));
    onConfirm('equal', splits);
  }

  function handleByItemConfirm() {
    const splitMap: Record<number, { items: OrderItem[]; amount: number }> = {};
    for (let i = 1; i <= splitCount; i++) {
      splitMap[i] = { items: [], amount: 0 };
    }
    items.forEach((item) => {
      const person = itemAssignments[item.id] || 1;
      splitMap[person].items.push(item);
      splitMap[person].amount += item.unitPrice * item.quantity;
    });
    const splits = Object.entries(splitMap).map(([person, data]) => ({
      person: parseInt(person),
      items: data.items.map((i) => i.id),
      amount: Math.round(data.amount * 100) / 100,
    }));
    onConfirm('by_item', splits);
  }

  function handleCustomConfirm() {
    const splits = customAmounts.map((amount, i) => ({
      person: i + 1,
      amount: Math.round(amount * 100) / 100,
    }));
    onConfirm('custom', splits);
  }

  function updateCustomAmount(index: number, value: number) {
    const updated = [...customAmounts];
    updated[index] = value;
    setCustomAmounts(updated);
  }

  function adjustSplitCount(count: number) {
    setSplitCount(count);
    setCustomAmounts(Array(count).fill(Math.round((total / count) * 100) / 100));
  }

  const customTotal = customAmounts.reduce((sum, a) => sum + a, 0);
  const customDiff = Math.abs(total - customTotal);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-slate-900 border border-white/10 rounded-2xl w-full max-w-md mx-4 shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/10 shrink-0">
          <h2 className="text-white font-semibold text-lg flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-400" />
            Split Bill
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Split type tabs */}
        <div className="flex p-2 gap-1 border-b border-white/10 shrink-0">
          {([
            { type: 'equal' as const, label: 'Equal', icon: Users },
            { type: 'by_item' as const, label: 'By Item', icon: LayoutGrid },
            { type: 'custom' as const, label: 'Custom', icon: DollarSign },
          ]).map(({ type, label, icon: Icon }) => (
            <button
              key={type}
              onClick={() => setSplitType(type)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-all ${
                splitType === type
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          <div className="text-center">
            <p className="text-slate-400 text-sm">Total Amount</p>
            <p className="text-white text-2xl font-bold">₹{total.toFixed(2)}</p>
          </div>

          {/* Split count selector */}
          <div className="flex items-center justify-center gap-2">
            <span className="text-slate-400 text-sm">Split into</span>
            {[2, 3, 4, 5, 6, 7, 8].map((n) => (
              <button
                key={n}
                onClick={() => adjustSplitCount(n)}
                className={`w-8 h-8 rounded-lg text-sm font-medium transition-all ${
                  splitCount === n ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {n}
              </button>
            ))}
          </div>

          {/* Equal split view */}
          {splitType === 'equal' && (
            <div className="space-y-2">
              {Array.from({ length: splitCount }, (_, i) => (
                <div key={i} className="flex items-center justify-between bg-slate-800 rounded-xl p-3">
                  <span className="text-slate-300 text-sm">Person {i + 1}</span>
                  <span className="text-white font-semibold">₹{equalAmount.toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}

          {/* By item view */}
          {splitType === 'by_item' && (
            <div className="space-y-2">
              {items.map((item) => (
                <div key={item.id} className="flex items-center justify-between bg-slate-800 rounded-xl p-3">
                  <div>
                    <p className="text-white text-sm">{item.productName}</p>
                    <p className="text-slate-400 text-xs">₹{(item.unitPrice * item.quantity).toFixed(2)}</p>
                  </div>
                  <select
                    value={itemAssignments[item.id] || 1}
                    onChange={(e) => setItemAssignments({ ...itemAssignments, [item.id]: parseInt(e.target.value) })}
                    className="bg-slate-700 text-white text-sm rounded-lg px-2 py-1 border border-white/10"
                  >
                    {Array.from({ length: splitCount }, (_, i) => (
                      <option key={i + 1} value={i + 1}>Person {i + 1}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          {/* Custom amounts view */}
          {splitType === 'custom' && (
            <div className="space-y-2">
              {customAmounts.map((amount, i) => (
                <div key={i} className="flex items-center gap-3 bg-slate-800 rounded-xl p-3">
                  <span className="text-slate-300 text-sm w-20">Person {i + 1}</span>
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">₹</span>
                    <input
                      type="number"
                      value={amount}
                      onChange={(e) => updateCustomAmount(i, parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-1.5 pl-8 text-white text-sm"
                      min="0"
                      step="0.01"
                    />
                  </div>
                </div>
              ))}
              {customDiff > 0.01 && (
                <p className="text-red-400 text-xs text-center">
                  Difference: ₹{customDiff.toFixed(2)} {customTotal < total ? '(under)' : '(over)'}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="p-4 border-t border-white/10 flex gap-2 shrink-0">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors text-sm font-medium">
            Cancel
          </button>
          <button
            onClick={() => {
              if (splitType === 'equal') handleEqualConfirm();
              else if (splitType === 'by_item') handleByItemConfirm();
              else handleCustomConfirm();
            }}
            disabled={splitType === 'custom' && customDiff > 0.01}
            className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white hover:bg-indigo-500 transition-colors text-sm font-medium disabled:opacity-50"
          >
            Confirm Split
          </button>
        </div>
      </div>
    </div>
  );
}
