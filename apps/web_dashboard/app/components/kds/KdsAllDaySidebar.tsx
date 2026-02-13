
'use client';

import { useMemo } from 'react';
import { KdsOrder } from '../../lib/kds-types';

interface KdsAllDaySidebarProps {
  orders: KdsOrder[];
  isOpen: boolean;
  onClose: () => void;
}

export default function KdsAllDaySidebar({ orders, isOpen, onClose }: KdsAllDaySidebarProps) {
  const aggregatedItems = useMemo(() => {
    const counts: Record<string, { name: string; total: number; pending: number; ready: number }> = {};

    orders.forEach(order => {
      // Only count active orders
      if (order.status === 'completed' || order.status === 'served' as any) return;

      order.items.forEach(item => {
        // Skip served items
        if (item.status === 'served' || item.status === 'bumped' as any) return;

        const key = item.productName; // Could add variant logic here
        if (!counts[key]) {
          counts[key] = { name: item.productName, total: 0, pending: 0, ready: 0 };
        }

        counts[key].total += item.quantity;
        if (item.status === 'pending') counts[key].pending += item.quantity;
        if (item.status === 'ready') counts[key].ready += item.quantity;
      });
    });

    return Object.values(counts).sort((a, b) => b.total - a.total);
  }, [orders]);

  if (!isOpen) return null;

  return (
    <div className="fixed right-0 top-0 bottom-0 w-80 bg-slate-900 border-l border-slate-800 shadow-2xl transform transition-transform z-50 flex flex-col">
      <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-950">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <span>📊</span> All Day Count
        </h2>
        <button 
          onClick={onClose}
          className="p-2 hover:bg-slate-800 rounded text-slate-400 hover:text-white"
        >
          ✕
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 scrollbar-thin scrollbar-thumb-slate-700">
        {aggregatedItems.length === 0 ? (
            <div className="text-center text-slate-500 mt-10">No active items</div>
        ) : (
            <div className="space-y-2">
            {aggregatedItems.map((item) => (
                <div key={item.name} className="flex justify-between items-center p-3 bg-slate-800 rounded-lg border border-slate-700">
                <div className="flex-1">
                    <div className="text-lg font-semibold text-slate-100">{item.name}</div>
                    <div className="text-xs text-slate-400 mt-1 flex gap-2">
                        {item.pending > 0 && <span className="text-amber-500">{item.pending} Prep</span>}
                        {item.ready > 0 && <span className="text-green-500">{item.ready} Ready</span>}
                    </div>
                </div>
                <div className="text-2xl font-bold text-white bg-slate-700 px-3 py-1 rounded w-16 text-center">
                    {item.total}
                </div>
                </div>
            ))}
            </div>
        )}
      </div>
      
      <div className="p-4 bg-slate-950 border-t border-slate-800 text-xs text-slate-500 text-center">
        Total Items: {aggregatedItems.reduce((acc, i) => acc + i.total, 0)}
      </div>
    </div>
  );
}
