'use client';

import { Clock } from 'lucide-react';
import type { KdsOrder } from '../../lib/useKdsReducer';

interface KdsExpoLayoutProps {
  orders: KdsOrder[];
  onBumpItem: (orderId: string, itemId: string) => void;
  onBumpOrder: (orderId: string) => void;
  onPrint: (orderId: string) => void;
  now: number;
}

export default function KdsExpoLayout({ orders, onBumpOrder, now }: KdsExpoLayoutProps) {
  // Expo view shows only ready items
  const readyOrders = orders.filter(o => o.items.some(i => i.status === 'ready'));

  return (
    <div className="h-full p-4 overflow-y-auto">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {readyOrders.map((order) => {
          const readyItems = order.items.filter(i => i.status === 'ready');
          const elapsedMinutes = Math.floor((now - new Date(order.createdAt).getTime()) / 60000);

          return (
            <div
              key={order.id}
              className="bg-green-500/20 border-2 border-green-500 rounded-xl p-4"
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="text-2xl font-bold text-white">#{order.orderNumber}</h3>
                  {order.tableNumber && (
                    <p className="text-sm text-slate-400">Table {order.tableNumber}</p>
                  )}
                </div>
                <div className="bg-green-600 px-3 py-1 rounded-md font-bold text-white text-sm">
                  <Clock className="w-4 h-4 inline mr-1" />
                  {elapsedMinutes}m
                </div>
              </div>

              <div className="space-y-2 mb-3">
                {readyItems.map((item) => (
                  <div key={item.id} className="bg-green-600 text-white p-3 rounded-lg">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl font-bold">{item.quantity}x</span>
                      <span className="font-medium">{item.productName}</span>
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={() => onBumpOrder(order.id)}
                className="w-full bg-green-600 hover:bg-green-500 text-white font-bold py-3 rounded-lg transition-colors"
              >
                Serve Order
              </button>
            </div>
          );
        })}
      </div>

      {readyOrders.length === 0 && (
        <div className="flex items-center justify-center h-full text-slate-500 text-xl">
          No orders ready for pickup
        </div>
      )}
    </div>
  );
}
