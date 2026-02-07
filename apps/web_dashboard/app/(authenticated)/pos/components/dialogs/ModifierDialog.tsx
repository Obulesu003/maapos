'use client';

import { useState } from 'react';
import { Product, Modifier } from '../../../../lib/api';

interface ModifierDialogProps {
  product: Product;
  onConfirm: (product: Product, quantity: number, selectedModifiers: Modifier[], notes: string) => void;
  onClose: () => void;
}

export default function ModifierDialog({ product, onConfirm, onClose }: ModifierDialogProps) {
  const [quantity, setQuantity] = useState(1);
  const [selectedModifiers, setSelectedModifiers] = useState<Modifier[]>([]);
  const [notes, setNotes] = useState('');

  const modifiers = product.modifiers || [];
  const requiredModifiers = modifiers.filter(m => m.isRequired);
  const optionalModifiers = modifiers.filter(m => !m.isRequired);

  // Toggle modifier - for required modifiers, it acts like radio buttons (single selection)
  function toggleModifier(modifier: Modifier, isRequired: boolean) {
    if (isRequired) {
      // For required modifiers: radio button behavior (only one can be selected)
      // Remove any other required modifiers and add this one
      const otherSelected = selectedModifiers.filter(m => !requiredModifiers.find(rm => rm.id === m.id));
      setSelectedModifiers([...otherSelected, modifier]);
    } else {
      // For optional modifiers: checkbox behavior (toggle)
      if (selectedModifiers.find(m => m.id === modifier.id)) {
        setSelectedModifiers(selectedModifiers.filter(m => m.id !== modifier.id));
      } else {
        setSelectedModifiers([...selectedModifiers, modifier]);
      }
    }
  }

  function isModifierSelected(modifier: Modifier) {
    return selectedModifiers.some(m => m.id === modifier.id);
  }

  function calculateTotal() {
    const modifierTotal = selectedModifiers.reduce((sum, m) => sum + m.price, 0);
    return (product.price + modifierTotal) * quantity;
  }

  function handleConfirm() {
    // Check if at least one required modifier is selected (if there are any required options)
    if (requiredModifiers.length > 0) {
      const hasRequiredSelection = selectedModifiers.some(sm =>
        requiredModifiers.some(rm => rm.id === sm.id)
      );

      if (!hasRequiredSelection) {
        alert('Please select one of the required options');
        return;
      }
    }

    onConfirm(product, quantity, selectedModifiers, notes);
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-slate-800 shadow-xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">{product.name}</h2>
            <p className="text-indigo-400">₹{product.price}</p>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-white">
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-4 space-y-6">
          {/* Quantity */}
          <div>
            <label className="block text-sm text-slate-400 mb-2">Quantity</label>
            <div className="flex items-center gap-4">
              <button
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="w-10 h-10 rounded-lg bg-slate-800 text-white hover:bg-slate-700 flex items-center justify-center text-xl"
              >
                −
              </button>
              <span className="text-2xl font-bold text-white w-12 text-center">{quantity}</span>
              <button
                onClick={() => setQuantity(quantity + 1)}
                className="w-10 h-10 rounded-lg bg-slate-800 text-white hover:bg-slate-700 flex items-center justify-center text-xl"
              >
                +
              </button>
            </div>
          </div>

          {/* Required Modifiers */}
          {requiredModifiers.length > 0 && (
            <div>
              <label className="block text-sm text-slate-400 mb-2">
                Required Options <span className="text-red-400">*</span>
              </label>
              <div className="space-y-2">
                {requiredModifiers.map(modifier => (
                  <button
                    key={modifier.id}
                    onClick={() => toggleModifier(modifier, true)}
                    className={`w-full p-3 rounded-lg border flex items-center justify-between transition-all ${isModifierSelected(modifier)
                      ? 'bg-indigo-600/20 border-indigo-500 text-white'
                      : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'
                      }`}
                  >
                    <span>{modifier.name}</span>
                    <span className="text-sm">
                      {modifier.price > 0 ? `+₹${modifier.price}` : 'Included'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Optional Modifiers */}
          {optionalModifiers.length > 0 && (
            <div>
              <label className="block text-sm text-slate-400 mb-2">Add-ons</label>
              <div className="space-y-2">
                {optionalModifiers.map(modifier => (
                  <button
                    key={modifier.id}
                    onClick={() => toggleModifier(modifier, false)}
                    className={`w-full p-3 rounded-lg border flex items-center justify-between transition-all ${isModifierSelected(modifier)
                      ? 'bg-emerald-600/20 border-emerald-500 text-white'
                      : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'
                      }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`w-5 h-5 rounded border flex items-center justify-center ${isModifierSelected(modifier)
                        ? 'bg-emerald-500 border-emerald-500'
                        : 'border-slate-600'
                        }`}>
                        {isModifierSelected(modifier) && <span className="text-white text-sm">✓</span>}
                      </span>
                      <span>{modifier.name}</span>
                    </div>
                    <span className="text-sm">+₹{modifier.price}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-sm text-slate-400 mb-2">Special Instructions</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any special requests..."
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-white placeholder-slate-500 resize-none"
              rows={2}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800">
          <button
            onClick={handleConfirm}
            className="w-full py-4 bg-indigo-600 rounded-xl text-white font-bold text-lg hover:bg-indigo-500 transition-colors"
          >
            Add to Order • ₹{calculateTotal()}
          </button>
        </div>
      </div>
    </div>
  );
}
