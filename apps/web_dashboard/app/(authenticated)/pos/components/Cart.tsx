'use client';

import { CartItem } from '../page';
import { Moon, ShoppingBag, ShoppingCart } from 'lucide-react';

interface CartProps {
  items: CartItem[];
  onUpdateQuantity: (itemId: string, quantity: number) => void;
  onRemove: (itemId: string) => void;
  onToggleUnit: (itemId: string) => void;
  subtotal: number;
  nightSurge: number;
  discountAmount: number;
  tax: number;
  total: number;
  onClose?: () => void;
}

export default function Cart({
  items,
  onUpdateQuantity,
  onRemove,
  onToggleUnit,
  subtotal,
  nightSurge,
  discountAmount,
  tax,
  total,
  onClose
}: CartProps) {
  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-transparent">
      {/* Cart Header */}
      <div className="p-4 border-b border-white/10 bg-slate-800 shadow-lg z-10 flex-shrink-0 flex items-center justify-between">
        <h2 className="text-xl font-black text-white flex items-center gap-3 font-display tracking-wide">
          <div className="p-2 bg-indigo-500/20 rounded-lg border border-indigo-500/30">
            <ShoppingBag className="w-5 h-5 text-indigo-400" />
          </div>
          Current Order
        </h2>

        <div className="flex items-center gap-2">
          <span className="bg-white/10 text-white text-xs font-bold px-3 py-1 rounded-full border border-white/5">
            {items.length} Items
          </span>

          {onClose && (
            <button
              onClick={onClose}
              className="ml-1 p-1.5 bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white rounded-full transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
            </button>
          )}
        </div>
      </div>

      {/* Cart Items - Scrollable Area with min-h-0 for Flexbox */}
      <div className="flex-1 overflow-y-auto min-h-0 p-3 space-y-2 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-500 opacity-60">
            <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-3 border border-white/5">
              <ShoppingCart className="w-8 h-8 opacity-50 text-slate-400" />
            </div>
            <p className="font-bold text-base text-slate-400">Cart is empty</p>
            <p className="text-xs text-slate-600">Start adding items</p>
          </div>
        ) : (
          items.map(item => (
            <CartItemCard
              key={item.id}
              item={item}
              onUpdateQuantity={onUpdateQuantity}
              onRemove={onRemove}
              onToggleUnit={onToggleUnit}
            />
          ))
        )}
      </div>

      {/* Order Summary */}
      <div className="p-5 border-t border-white/10 bg-slate-900 relative flex-shrink-0 shadow-[0_-5px_20px_rgba(0,0,0,0.2)]">
        <div className="space-y-2 mb-3">
          <div className="flex justify-between text-slate-400 text-xs font-medium">
            <span>Subtotal</span>
            <span>₹{subtotal.toFixed(2)}</span>
          </div>

          {nightSurge > 0 && (
            <div className="flex justify-between text-purple-400 text-xs font-medium">
              <span className="flex items-center gap-1.5">
                <Moon className="w-3 h-3" />
                Night Surge (20%)
              </span>
              <span>+₹{nightSurge.toFixed(2)}</span>
            </div>
          )}

          {discountAmount > 0 && (
            <div className="flex justify-between text-emerald-400 text-xs font-medium">
              <span>Discount</span>
              <span>-₹{discountAmount.toFixed(2)}</span>
            </div>
          )}

          {tax > 0 && (
            <div className="flex justify-between text-slate-400 text-xs font-medium">
              <span>GST (5%)</span>
              <span>₹{tax.toFixed(2)}</span>
            </div>
          )}
        </div>

        <div className="flex justify-between items-end pt-3 border-t border-dashed border-white/10">
          <span className="text-slate-300 font-bold text-sm mb-0.5">Total Payable</span>
          <span className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 to-white drop-shadow-[0_0_10px_rgba(99,102,241,0.5)]">
            ₹{total.toFixed(2)}
          </span>
        </div>
      </div>
    </div>
  );
}

interface CartItemCardProps {
  item: CartItem;
  onUpdateQuantity: (itemId: string, quantity: number) => void;
  onRemove: (itemId: string) => void;
  onToggleUnit: (itemId: string) => void;
}

function CartItemCard({ item, onUpdateQuantity, onRemove, onToggleUnit }: CartItemCardProps) {
  const itemTotal = item.unitPrice * item.quantity;

  return (
    <div className="bg-white/5 border border-white/5 rounded-xl p-3 transition-all group hover:bg-white/10 relative overflow-hidden">
      <div className="flex items-start justify-between gap-3 relative z-10">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="font-bold text-white truncate text-sm">{item.productName}</h4>
            {item.saleUnit && (
              <button
                onClick={() => onToggleUnit(item.id)}
                className={`flex items-center text-[10px] font-bold px-1.5 py-0.5 rounded transition-all border ${item.saleUnit === 'piece'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/30 hover:bg-amber-500/30'
                  : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30 hover:bg-indigo-500/30'
                  }`}
              >
                {item.saleUnit === 'piece' ? 'LOOSE' : 'PACK'}
              </button>
            )}
          </div>
          <p className="text-xs text-slate-400 font-medium mt-1">₹{Number(item.unitPrice).toFixed(2)} / unit</p>

          {item.modifiers && item.modifiers.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {item.modifiers.map((mod, i) => (
                <span key={i} className="text-[10px] bg-slate-800 text-slate-300 px-1.5 py-[2px] rounded-md border border-white/5">+{mod.name}</span>
              ))}
            </div>
          )}
          {item.notes && (
            <p className="mt-1.5 text-[10px] text-amber-300/80 bg-amber-500/5 px-2 py-0.5 rounded inline-block border border-amber-500/10">📝 {item.notes}</p>
          )}
        </div>

        {/* Larger Remove Button */}
        <button
          onClick={() => onRemove(item.id)}
          className="text-slate-500 hover:text-red-400 hover:bg-red-500/10 p-1.5 rounded-lg transition-colors h-8 w-8 flex items-center justify-center -mr-1"
        >
          ✕
        </button>
      </div>

      <div className="flex items-center justify-between mt-3 relative z-10">
        {/* Larger Quantity Controls */}
        <div className="flex items-center bg-slate-900/80 rounded-lg p-0.5 border border-white/5 gap-0.5 shadow-inner">
          <button
            onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
            className="w-8 h-8 rounded-md bg-white/5 text-white hover:bg-white/10 hover:text-red-400 flex items-center justify-center transition-colors font-bold text-lg active:scale-95"
          >
            −
          </button>
          <span className="w-8 text-center font-bold text-white text-sm">{item.quantity}</span>
          <button
            onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
            className="w-8 h-8 rounded-md bg-indigo-600 text-white hover:bg-indigo-500 flex items-center justify-center transition-colors font-bold text-lg shadow-lg shadow-indigo-600/30 active:scale-95"
          >
            +
          </button>
        </div>

        <span className="font-bold text-white text-base">₹{itemTotal.toFixed(2)}</span>
      </div>
    </div>
  );
}
