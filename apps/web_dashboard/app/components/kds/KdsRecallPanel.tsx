'use client';

import { useState } from 'react';
import { X, RotateCcw, Clock, Search, ChefHat, UtensilsCrossed } from 'lucide-react';
import type { KdsOrder } from '../../lib/useKdsReducer';

interface KdsRecallPanelProps {
  orders: KdsOrder[];
  onRecall: (orderId: string) => void;
  onClose: () => void;
}

function getTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60}m ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function getStatusBadge(status: string) {
  const styles: Record<string, { bg: string; text: string; label: string }> = {
    ready: { bg: 'bg-green-500/20', text: 'text-green-400', label: 'Ready' },
    served: { bg: 'bg-blue-500/20', text: 'text-blue-400', label: 'Served' },
    bumped: { bg: 'bg-indigo-500/20', text: 'text-indigo-400', label: 'Bumped' },
    preparing: { bg: 'bg-amber-500/20', text: 'text-amber-400', label: 'Preparing' },
    pending: { bg: 'bg-slate-500/20', text: 'text-slate-400', label: 'Pending' },
  };
  const s = styles[status] || styles.pending;
  return (
    <span className={`${s.bg} ${s.text} text-[10px] font-bold px-1.5 py-0.5 rounded uppercase`}>
      {s.label}
    </span>
  );
}

export default function KdsRecallPanel({ orders, onRecall, onClose }: KdsRecallPanelProps) {
  const [search, setSearch] = useState('');
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const filtered = orders.filter((order) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      String(order.orderNumber).includes(q) ||
      order.tableNumber?.toLowerCase().includes(q) ||
      order.items.some((i) => i.productName.toLowerCase().includes(q))
    );
  });

  const handleRecall = (orderId: string) => {
    if (confirmingId === orderId) {
      onRecall(orderId);
      setConfirmingId(null);
    } else {
      setConfirmingId(orderId);
      // Auto-reset confirmation after 3 seconds
      setTimeout(() => setConfirmingId((prev) => (prev === orderId ? null : prev)), 3000);
    }
  };

  return (
    <div className="bg-slate-900/95 backdrop-blur-sm border border-white/10 rounded-xl shadow-2xl max-w-5xl mx-auto overflow-hidden">
      {/* Header */}
      <div className="bg-slate-800 px-5 py-4 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="bg-amber-500/20 p-2 rounded-lg">
            <RotateCcw className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Recall Orders</h2>
            <p className="text-xs text-slate-400">
              {filtered.length} completed order{filtered.length !== 1 ? 's' : ''} available
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search order #, table, item..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-slate-700 text-white placeholder-slate-400 text-sm rounded-lg pl-9 pr-3 py-2 w-64 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            />
          </div>

          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Order Grid */}
      <div className="p-4 max-h-[65vh] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-500">
            <ChefHat className="w-16 h-16 mb-4 opacity-30" />
            <p className="text-lg font-medium">
              {search ? 'No orders match your search' : 'No completed orders to recall'}
            </p>
            <p className="text-sm mt-1">
              {search ? 'Try a different search term' : 'Completed orders will appear here'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filtered.map((order) => {
              const totalItems = order.items.reduce((s, i) => s + i.quantity, 0);
              const isConfirming = confirmingId === order.id;

              return (
                <div
                  key={order.id}
                  className="bg-slate-800/80 border border-slate-700 rounded-xl overflow-hidden hover:border-slate-600 transition-all"
                >
                  {/* Order Header */}
                  <div className="px-4 py-3 bg-slate-800 border-b border-slate-700/50">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-xl font-bold text-white">#{order.orderNumber}</h3>
                        {order.tableNumber && (
                          <p className="text-sm text-slate-400 mt-0.5">Table {order.tableNumber}</p>
                        )}
                      </div>
                      <div className="text-right">
                        <div className="flex items-center gap-1 text-slate-400 text-xs">
                          <Clock className="w-3 h-3" />
                          {getTimeAgo(order.createdAt)}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>

                    {/* Summary badges */}
                    <div className="flex items-center gap-2 mt-2">
                      <span className="bg-slate-700 text-slate-300 text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
                        <UtensilsCrossed className="w-3 h-3" />
                        {totalItems} item{totalItems !== 1 ? 's' : ''}
                      </span>
                      {order.priority && order.priority !== 'normal' && (
                        <span className="bg-red-500/20 text-red-400 text-xs font-bold px-2 py-0.5 rounded-full uppercase">
                          {order.priority}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Items List */}
                  <div className="px-4 py-2 space-y-1.5 max-h-40 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-600">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="text-slate-300 font-medium shrink-0">{item.quantity}x</span>
                          <span className="text-slate-200 truncate">{item.productName}</span>
                        </div>
                        {getStatusBadge(item.status)}
                      </div>
                    ))}
                  </div>

                  {/* Recall Button */}
                  <div className="px-4 py-3 border-t border-slate-700/50">
                    <button
                      onClick={() => handleRecall(order.id)}
                      className={`w-full py-2.5 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                        isConfirming
                          ? 'bg-amber-500 hover:bg-amber-400 text-black'
                          : 'bg-slate-700 hover:bg-amber-600 text-white hover:text-white'
                      }`}
                    >
                      <RotateCcw className="w-4 h-4" />
                      {isConfirming ? 'Confirm Recall?' : 'Recall to Kitchen'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer hint */}
      <div className="bg-slate-800/50 px-5 py-2 border-t border-white/5 text-center">
        <p className="text-xs text-slate-500">
          Press <kbd className="bg-slate-700 px-1.5 py-0.5 rounded text-slate-300 font-mono">R</kbd> to toggle recall panel
        </p>
      </div>
    </div>
  );
}
