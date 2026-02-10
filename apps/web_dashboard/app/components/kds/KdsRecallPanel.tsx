'use client';

import type { KdsOrder } from '../../lib/kds-types';

interface KdsRecallPanelProps {
  orders: KdsOrder[];
  onRecall: (orderId: string) => void;
  onClose: () => void;
}

export default function KdsRecallPanel({ orders, onRecall, onClose }: KdsRecallPanelProps) {
  if (orders.length === 0) {
    return (
      <div className="bg-slate-900/90 backdrop-blur-sm rounded-xl border border-slate-700 p-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
            Recall Panel
          </h2>
          <button onClick={onClose} className="text-slate-500 hover:text-white text-sm">
            Close
          </button>
        </div>
        <p className="text-slate-500 text-sm text-center py-4">No recently bumped orders</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-900/90 backdrop-blur-sm rounded-xl border border-slate-700 p-4 mb-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
          Recall Panel ({orders.length})
        </h2>
        <button onClick={onClose} className="text-slate-500 hover:text-white text-sm">
          Close
        </button>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {orders.slice(0, 10).map((order) => (
          <button
            key={order.id}
            onClick={() => onRecall(order.id)}
            className="flex-shrink-0 bg-slate-800/60 hover:bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 transition-all text-left"
          >
            <span className="text-white font-bold text-sm">#{order.orderNumber}</span>
            {order.tableNumber && (
              <span className="text-slate-400 text-xs ml-2">T{order.tableNumber}</span>
            )}
            <p className="text-slate-500 text-[10px] mt-0.5">
              {order.items.length} item{order.items.length !== 1 ? 's' : ''}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
