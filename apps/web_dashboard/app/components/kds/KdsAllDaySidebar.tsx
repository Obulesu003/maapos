'use client';

import { X } from 'lucide-react';
import type { KdsOrder } from '../../lib/useKdsReducer';

interface KdsAllDaySidebarProps {
  orders: KdsOrder[];
  isOpen: boolean;
  onClose: () => void;
}

export default function KdsAllDaySidebar({ orders, isOpen, onClose }: KdsAllDaySidebarProps) {
  if (!isOpen) return null;

  // Group by product
  const productCounts = orders.reduce((acc, order) => {
    order.items.forEach(item => {
      const key = item.productName;
      acc[key] = (acc[key] || 0) + item.quantity;
    });
    return acc;
  }, {} as Record<string, number>);

  const sortedProducts = Object.entries(productCounts).sort((a, b) => b[1] - a[1]);

  return (
    <div className="fixed right-0 top-0 bottom-0 w-80 bg-slate-900 border-l border-white/10 shadow-2xl z-30 overflow-y-auto">
      <div className="sticky top-0 bg-slate-900 border-b border-white/10 p-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-white">All Day Summary</h2>
        <button
          onClick={onClose}
          className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
        >
          <X className="w-5 h-5 text-slate-400" />
        </button>
      </div>

      <div className="p-4 space-y-2">
        {sortedProducts.length === 0 ? (
          <div className="text-center py-8 text-slate-500">No items yet</div>
        ) : (
          sortedProducts.map(([product, count]) => (
            <div
              key={product}
              className="bg-slate-800 rounded-lg p-3 flex items-center justify-between"
            >
              <span className="text-white font-medium">{product}</span>
              <span className="text-2xl font-bold text-indigo-400">{count}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
