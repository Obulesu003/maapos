'use client';

import { useState } from 'react';
import { OrderItem } from '../../../lib/api';

interface SplitBillDialogProps {
  items: OrderItem[];
  total: number;
  onConfirm: (splits: SplitResult[]) => void;
  onClose: () => void;
}

export interface SplitResult {
  personId: number;
  items: OrderItem[];
  total: number;
}

type SplitMode = 'equal' | 'by_item' | 'custom';

export default function SplitBillDialog({ items, total, onConfirm, onClose }: SplitBillDialogProps) {
  const [splitMode, setSplitMode] = useState<SplitMode>('equal');
  const [numberOfPeople, setNumberOfPeople] = useState(2);
  const [itemAssignments, setItemAssignments] = useState<Record<string, number>>({});
  const [customAmounts, setCustomAmounts] = useState<number[]>([]);

  // Calculate equal split
  const equalSplitAmount = total / numberOfPeople;

  // Calculate by item split
  function getItemSplits(): SplitResult[] {
    const splits: SplitResult[] = [];
    
    for (let i = 0; i < numberOfPeople; i++) {
      const personItems = items.filter((_, idx) => itemAssignments[idx.toString()] === i);
      const personTotal = personItems.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0);
      splits.push({
        personId: i + 1,
        items: personItems,
        total: personTotal
      });
    }
    
    return splits;
  }

  function assignItemToPerson(itemIndex: number, personId: number) {
    setItemAssignments({
      ...itemAssignments,
      [itemIndex.toString()]: personId
    });
  }

  function handleConfirm() {
    let splits: SplitResult[];
    
    if (splitMode === 'equal') {
      splits = Array.from({ length: numberOfPeople }, (_, i) => ({
        personId: i + 1,
        items: [],
        total: equalSplitAmount
      }));
    } else if (splitMode === 'by_item') {
      splits = getItemSplits();
    } else {
      splits = customAmounts.map((amount, i) => ({
        personId: i + 1,
        items: [],
        total: amount
      }));
    }
    
    onConfirm(splits);
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 rounded-2xl w-full max-w-lg border border-slate-800 shadow-xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-slate-800">
          <h2 className="text-lg font-bold text-white">Split Bill</h2>
          <p className="text-slate-400">Total: <span className="text-indigo-400 font-bold">₹{total.toFixed(2)}</span></p>
        </div>

        {/* Split Mode Selection */}
        <div className="p-4 border-b border-slate-800">
          <div className="flex gap-2">
            {[
              { id: 'equal' as SplitMode, label: 'Equal Split', icon: '⚖️' },
              { id: 'by_item' as SplitMode, label: 'By Item', icon: '📋' },
              { id: 'custom' as SplitMode, label: 'Custom', icon: '✏️' },
            ].map(mode => (
              <button
                key={mode.id}
                onClick={() => setSplitMode(mode.id)}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${
                  splitMode === mode.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                }`}
              >
                <span>{mode.icon}</span>
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-4 space-y-4">
          {/* Number of People */}
          <div>
            <label className="block text-sm text-slate-400 mb-2">Number of People</label>
            <div className="flex items-center gap-4">
              <button
                onClick={() => setNumberOfPeople(Math.max(2, numberOfPeople - 1))}
                className="w-10 h-10 rounded-lg bg-slate-800 text-white hover:bg-slate-700 flex items-center justify-center text-xl"
              >
                −
              </button>
              <span className="text-2xl font-bold text-white w-12 text-center">{numberOfPeople}</span>
              <button
                onClick={() => setNumberOfPeople(Math.min(10, numberOfPeople + 1))}
                className="w-10 h-10 rounded-lg bg-slate-800 text-white hover:bg-slate-700 flex items-center justify-center text-xl"
              >
                +
              </button>
            </div>
          </div>

          {/* Equal Split Display */}
          {splitMode === 'equal' && (
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: numberOfPeople }, (_, i) => (
                <div key={i} className="bg-slate-800 rounded-lg p-3 text-center">
                  <p className="text-slate-400 text-sm">Person {i + 1}</p>
                  <p className="text-xl font-bold text-white">₹{equalSplitAmount.toFixed(2)}</p>
                </div>
              ))}
            </div>
          )}

          {/* By Item Split */}
          {splitMode === 'by_item' && (
            <div className="space-y-2">
              <p className="text-sm text-slate-400">Assign items to each person</p>
              {items.map((item, idx) => (
                <div key={idx} className="bg-slate-800 rounded-lg p-3 flex items-center justify-between">
                  <div>
                    <p className="text-white">{item.quantity}x {item.productName}</p>
                    <p className="text-sm text-indigo-400">₹{(item.unitPrice * item.quantity).toFixed(2)}</p>
                  </div>
                  <select
                    value={itemAssignments[idx.toString()] ?? ''}
                    onChange={(e) => assignItemToPerson(idx, parseInt(e.target.value))}
                    className="bg-slate-700 border border-slate-600 rounded-lg px-3 py-1 text-white"
                  >
                    <option value="">Assign...</option>
                    {Array.from({ length: numberOfPeople }, (_, i) => (
                      <option key={i} value={i}>Person {i + 1}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          {/* Custom Split */}
          {splitMode === 'custom' && (
            <div className="space-y-2">
              <p className="text-sm text-slate-400">Enter custom amounts</p>
              {Array.from({ length: numberOfPeople }, (_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-slate-400 w-20">Person {i + 1}</span>
                  <input
                    type="number"
                    value={customAmounts[i] || ''}
                    onChange={(e) => {
                      const newAmounts = [...customAmounts];
                      newAmounts[i] = parseFloat(e.target.value) || 0;
                      setCustomAmounts(newAmounts);
                    }}
                    className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white"
                    placeholder="₹0.00"
                  />
                </div>
              ))}
              {customAmounts.length > 0 && (
                <div className="text-sm text-right">
                  <span className={
                    Math.abs(customAmounts.reduce((a, b) => a + b, 0) - total) < 0.01
                      ? 'text-emerald-400'
                      : 'text-red-400'
                  }>
                    Total: ₹{customAmounts.reduce((a, b) => a + b, 0).toFixed(2)} / ₹{total.toFixed(2)}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="p-4 border-t border-slate-800 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-3 bg-slate-800 rounded-lg text-white font-medium hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            className="flex-1 py-3 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500"
          >
            Confirm Split
          </button>
        </div>
      </div>
    </div>
  );
}
