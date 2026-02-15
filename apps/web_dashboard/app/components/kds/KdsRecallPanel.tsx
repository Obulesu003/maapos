'use client';

import { X, RotateCcw } from 'lucide-react';
import type { KdsOrder } from '../../lib/useKdsReducer';

interface KdsRecallPanelProps {
  orders: KdsOrder[];
  onRecall: (orderId: string) => void;
  onClose: () => void;
}

export default function KdsRecallPanel({ orders, onRecall, onClose }: KdsRecallPanelProps) {
  return (
    <div className="bg-slate-900 border border-white/10 rounded-xl p-4 shadow-2xl max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <RotateCcw className="w-5 h-5" />
          Recall Orders
        </h2>
        <button
          onClick={onClose}
          className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
        >
          <X className="w-5 h-5 text-slate-400" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[60vh] overflow-y-auto">
        {orders.length === 0 ? (
          <div className="col-span-full text-center py-8 text-slate-500">
            No completed orders to recall
          </div>
        ) : (
          orders.map((order) => (
            <button
              key={order.id}
              onClick={() => onRecall(order.id)}
              className="bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg p-3 text-left transition-all"
            >
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h3 className="text-lg font-bold text-white">#{order.orderNumber}</h3>
                  {order.tableNumber && (
                    <p className="text-xs text-slate-400">Table {order.tableNumber}</p>
                  )}
                </div>
                <div className="text-xs text-slate-400">
                  {new Date(order.createdAt).toLocaleTimeString()}
                </div>
              </div>

              <div className="text-sm text-slate-300">
                {order.items.map((item) => (
                  <div key={item.id}>
                    {item.quantity}x {item.productName}
                  </div>
                ))}
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
