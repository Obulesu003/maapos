'use client';

import { useState, useEffect } from 'react';
import { Clock, RotateCcw, Trash2, Package } from 'lucide-react';

interface HeldOrder {
  id: string;
  table_id: string | null;
  customer_name: string | null;
  items: any[];
  order_type: string;
  notes: string | null;
  held_at: string;
  expires_at: string;
}

interface HeldOrdersPanelProps {
  heldOrders: HeldOrder[];
  onRecall: (heldOrder: HeldOrder) => void;
  onDiscard: (heldOrderId: string) => void;
  onRefresh: () => void;
}

function getTimeRemaining(expiresAt: string): string {
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return 'Expired';
  const hours = Math.floor(diff / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function getTimeAgo(heldAt: string): string {
  const diff = Date.now() - new Date(heldAt).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m ago`;
}

export default function HeldOrdersPanel({ heldOrders, onRecall, onDiscard, onRefresh }: HeldOrdersPanelProps) {
  const [now, setNow] = useState(Date.now());

  // Update every minute for time display
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  if (heldOrders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Package className="w-12 h-12 text-slate-600 mb-3" />
        <p className="text-slate-400 text-sm">No held orders</p>
        <p className="text-slate-500 text-xs mt-1">Orders you hold will appear here</p>
      </div>
    );
  }

  return (
    <div className="space-y-2 p-2">
      <div className="flex items-center justify-between px-2 mb-2">
        <h3 className="text-white font-medium text-sm">
          Held Orders ({heldOrders.length})
        </h3>
        <button
          onClick={onRefresh}
          className="text-slate-400 hover:text-white transition-colors p-1"
          title="Refresh"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {heldOrders.map((order) => {
        const itemCount = order.items.reduce((sum: number, item: any) => sum + (item.quantity || 1), 0);
        const timeRemaining = getTimeRemaining(order.expires_at);
        const isExpiringSoon = new Date(order.expires_at).getTime() - Date.now() < 1800000; // 30 min

        return (
          <div
            key={order.id}
            className="bg-slate-800 border border-white/5 rounded-xl p-3 space-y-2"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-white text-sm font-medium">
                  {order.customer_name || `${order.order_type.replace('_', ' ')} order`}
                </p>
                <p className="text-slate-400 text-xs">
                  {itemCount} items · {getTimeAgo(order.held_at)}
                </p>
              </div>
              <div className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${
                isExpiringSoon ? 'bg-red-500/20 text-red-400' : 'bg-slate-700 text-slate-400'
              }`}>
                <Clock className="w-3 h-3" />
                {timeRemaining}
              </div>
            </div>

            {/* Item preview */}
            <div className="text-slate-500 text-xs truncate">
              {order.items.slice(0, 3).map((item: any, i: number) => (
                <span key={i}>
                  {i > 0 && ', '}
                  {item.quantity || 1}x {item.productName || item.name}
                </span>
              ))}
              {order.items.length > 3 && ` +${order.items.length - 3} more`}
            </div>

            {order.notes && (
              <p className="text-yellow-400/70 text-xs italic">Note: {order.notes}</p>
            )}

            {/* Actions */}
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => onRecall(order)}
                className="flex-1 flex items-center justify-center gap-1.5 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-medium hover:bg-indigo-500 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                Recall
              </button>
              <button
                onClick={() => onDiscard(order.id)}
                className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-red-500/10 text-red-400 rounded-lg text-xs font-medium hover:bg-red-500/20 transition-colors"
              >
                <Trash2 className="w-3 h-3" />
                Discard
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
