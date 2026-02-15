'use client';

import type { KdsOrder } from '../../lib/useKdsReducer';

interface KdsTvLayoutProps {
  orders: KdsOrder[];
  columns: number;
  scrollInterval: number;
  isConnected: boolean;
  targetTatMinutes: number;
  stationName: string;
}

export default function KdsTvLayout({ orders, columns, stationName }: KdsTvLayoutProps) {
  return (
    <div className="h-full p-4 overflow-y-auto">
      <div className={`grid gap-4 grid-cols-${columns}`}>
        {orders.map((order) => (
          <div
            key={order.id}
            className="bg-slate-900 border-2 border-slate-700 rounded-xl p-4"
          >
            <div className="flex items-start justify-between mb-3">
              <h3 className="text-3xl font-bold text-white">#{order.orderNumber}</h3>
              {order.tableNumber && (
                <p className="text-lg text-slate-400">Table {order.tableNumber}</p>
              )}
            </div>

            <div className="space-y-2">
              {order.items.map((item) => (
                <div key={item.id} className="bg-slate-800 p-3 rounded-lg">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-bold text-white">{item.quantity}x</span>
                    <span className="text-white font-medium">{item.productName}</span>
                  </div>
                  {item.notes && (
                    <div className="text-sm text-slate-400 mt-1 italic">{item.notes}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {orders.length === 0 && (
        <div className="flex items-center justify-center h-full text-slate-500 text-2xl">
          No active orders - {stationName}
        </div>
      )}
    </div>
  );
}
