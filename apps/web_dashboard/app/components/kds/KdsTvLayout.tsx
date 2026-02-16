'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import type { KdsOrder } from '../../lib/useKdsReducer';

interface KdsTvLayoutProps {
  orders: KdsOrder[];
  columns: number;
  scrollInterval: number;
  isConnected: boolean;
  targetTatMinutes: number;
  stationName: string;
}

function getElapsedMinutes(createdAt: string): number {
  return (Date.now() - new Date(createdAt).getTime()) / 60000;
}

function getTimerColor(elapsedMinutes: number, targetTatMinutes: number): string {
  const ratio = elapsedMinutes / targetTatMinutes;
  if (ratio < 0.33) return 'text-green-400';
  if (ratio < 0.67) return 'text-amber-400';
  return 'text-red-400';
}

function getTimerBgColor(elapsedMinutes: number, targetTatMinutes: number): string {
  const ratio = elapsedMinutes / targetTatMinutes;
  if (ratio < 0.33) return 'bg-green-500/10 border-green-500/30';
  if (ratio < 0.67) return 'bg-amber-500/10 border-amber-500/30';
  return 'bg-red-500/10 border-red-500/30';
}

function formatElapsed(minutes: number): string {
  const m = Math.floor(minutes);
  const s = Math.floor((minutes - m) * 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function getItemStatusColor(status: string): string {
  switch (status) {
    case 'pending':
      return 'bg-slate-700 text-slate-300';
    case 'preparing':
      return 'bg-blue-600/30 text-blue-300';
    case 'ready':
      return 'bg-green-600/30 text-green-300';
    case 'served':
    case 'bumped':
      return 'bg-slate-600/30 text-slate-400';
    default:
      return 'bg-slate-700 text-slate-300';
  }
}

export default function KdsTvLayout({
  orders,
  columns,
  scrollInterval,
  isConnected,
  targetTatMinutes,
  stationName,
}: KdsTvLayoutProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [, setTick] = useState(0);

  // Force re-render every second to update timers
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  // Calculate pagination
  const ordersPerPage = columns * 3; // 3 rows
  const totalPages = Math.max(1, Math.ceil(orders.length / ordersPerPage));

  // Auto-scroll pages
  useEffect(() => {
    if (totalPages <= 1 || scrollInterval <= 0) return;

    const interval = setInterval(() => {
      setCurrentPage((prev) => (prev + 1) % totalPages);
    }, scrollInterval * 1000);

    return () => clearInterval(interval);
  }, [totalPages, scrollInterval]);

  // Reset page when orders change significantly
  useEffect(() => {
    if (currentPage >= totalPages) {
      setCurrentPage(0);
    }
  }, [totalPages, currentPage]);

  const pageOrders = useMemo(() => {
    const start = currentPage * ordersPerPage;
    return orders.slice(start, start + ordersPerPage);
  }, [orders, currentPage, ordersPerPage]);

  // Build grid-cols class safely (Tailwind needs full class names)
  const gridColsClass = useMemo(() => {
    const map: Record<number, string> = {
      1: 'grid-cols-1',
      2: 'grid-cols-2',
      3: 'grid-cols-3',
      4: 'grid-cols-4',
      5: 'grid-cols-5',
      6: 'grid-cols-6',
    };
    return map[columns] || 'grid-cols-4';
  }, [columns]);

  return (
    <div className="h-full flex flex-col bg-slate-950" ref={containerRef}>
      {/* Header Bar */}
      <div className="flex items-center justify-between px-6 py-3 bg-slate-900 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-bold text-white tracking-wide uppercase">
            {stationName === 'all' ? 'All Stations' : stationName}
          </h1>
          <span className="text-slate-400 text-lg">
            {orders.length} order{orders.length !== 1 ? 's' : ''}
          </span>
        </div>

        <div className="flex items-center gap-4">
          {/* Page indicator */}
          {totalPages > 1 && (
            <span className="text-slate-400 text-sm font-mono">
              Page {currentPage + 1} / {totalPages}
            </span>
          )}

          {/* Connection status */}
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${
            isConnected
              ? 'bg-green-500/10 text-green-400 border border-green-500/30'
              : 'bg-red-500/10 text-red-400 border border-red-500/30'
          }`}>
            {isConnected ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            {isConnected ? 'Live' : 'Offline'}
          </div>
        </div>
      </div>

      {/* Orders Grid */}
      <div className="flex-1 p-4 overflow-hidden">
        {orders.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <p className="text-4xl font-light text-slate-600">All caught up!</p>
              <p className="text-xl text-slate-700 mt-2">Waiting for new orders...</p>
            </div>
          </div>
        ) : (
          <div className={`grid ${gridColsClass} gap-4 h-full auto-rows-fr`}>
            {pageOrders.map((order) => {
              const elapsed = getElapsedMinutes(order.createdAt);
              const timerColor = getTimerColor(elapsed, targetTatMinutes);
              const timerBg = getTimerBgColor(elapsed, targetTatMinutes);
              const isRush = order.priority === 'high';

              return (
                <div
                  key={order.id}
                  className={`rounded-xl border-2 overflow-hidden flex flex-col ${
                    isRush
                      ? 'border-red-500 bg-red-950/40 animate-pulse-slow'
                      : elapsed >= targetTatMinutes
                        ? 'border-red-500/60 bg-slate-900'
                        : 'border-slate-700 bg-slate-900'
                  }`}
                >
                  {/* Order Header */}
                  <div className={`px-4 py-3 flex items-center justify-between shrink-0 ${
                    isRush ? 'bg-red-900/50' : 'bg-slate-800'
                  }`}>
                    <div className="flex items-center gap-3">
                      <span className="text-3xl font-black text-white">
                        #{order.orderNumber}
                      </span>
                      {order.tableNumber && (
                        <span className="text-lg text-slate-400 font-medium">
                          T{order.tableNumber}
                        </span>
                      )}
                      {isRush && (
                        <span className="bg-red-500 text-white text-xs font-black px-2 py-1 rounded uppercase tracking-wider">
                          RUSH
                        </span>
                      )}
                    </div>

                    {/* Timer */}
                    <div className={`px-3 py-1.5 rounded-lg border ${timerBg}`}>
                      <span className={`text-2xl font-mono font-bold ${timerColor}`}>
                        {formatElapsed(elapsed)}
                      </span>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="flex-1 overflow-y-auto p-3 space-y-2">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        className={`flex items-start gap-3 px-3 py-2 rounded-lg ${getItemStatusColor(item.status)}`}
                      >
                        <span className="text-2xl font-black shrink-0 min-w-[2.5rem] text-center">
                          {item.quantity}x
                        </span>
                        <div className="flex-1 min-w-0">
                          <span className="text-lg font-bold block truncate">
                            {item.productName}
                          </span>
                          {item.modifiers && item.modifiers.length > 0 && (
                            <span className="text-sm opacity-80 block truncate">
                              + {item.modifiers.map((m: any) => typeof m === 'string' ? m : m.name).join(', ')}
                            </span>
                          )}
                          {item.notes && (
                            <span className="text-sm italic opacity-70 block truncate">
                              ** {item.notes}
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-bold uppercase opacity-60 shrink-0">
                          {item.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Page dots */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 py-2 shrink-0">
          {Array.from({ length: totalPages }).map((_, i) => (
            <div
              key={i}
              className={`w-3 h-3 rounded-full transition-colors ${
                i === currentPage ? 'bg-white' : 'bg-slate-700'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
