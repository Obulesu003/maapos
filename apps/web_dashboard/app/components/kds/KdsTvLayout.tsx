'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import type { KdsOrder } from '../../lib/kds-types';

interface KdsTvLayoutProps {
  orders: KdsOrder[];
  stationName: string;
  columns?: number;
  scrollInterval?: number;
  isConnected: boolean;
  targetTatMinutes: number;
}

function getUrgency(createdAt: string, targetTatMinutes: number): 'green' | 'yellow' | 'red' {
  const diffMs = Date.now() - new Date(createdAt).getTime();
  const elapsedMin = diffMs / 60000;
  const ratio = targetTatMinutes > 0 ? elapsedMin / targetTatMinutes : 0;
  if (ratio < 0.5) return 'green';
  if (ratio <= 1) return 'yellow';
  return 'red';
}

const URGENCY_BORDER: Record<string, string> = {
  green: 'border-emerald-500',
  yellow: 'border-amber-500',
  red: 'border-red-500',
};

const URGENCY_TIMER: Record<string, string> = {
  green: 'text-emerald-400',
  yellow: 'text-amber-400',
  red: 'text-red-400',
};

function TvOrderCard({ order, targetTatMinutes }: { order: KdsOrder; targetTatMinutes: number }) {
  const [elapsed, setElapsed] = useState('');
  const [urgency, setUrgency] = useState<'green' | 'yellow' | 'red'>('green');

  useEffect(() => {
    function tick() {
      const diffMs = Date.now() - new Date(order.createdAt).getTime();
      const totalSec = Math.max(0, Math.floor(diffMs / 1000));
      const mins = Math.floor(totalSec / 60);
      const secs = totalSec % 60;
      setElapsed(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
      setUrgency(getUrgency(order.createdAt, targetTatMinutes));
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [order.createdAt, targetTatMinutes]);

  const isRush = order.priority === 'rush';

  return (
    <div
      className={`bg-gray-950 border-2 rounded-lg overflow-hidden ${
        isRush ? 'border-red-500' : URGENCY_BORDER[urgency]
      }`}
    >
      {/* Header */}
      <div
        className={`px-4 py-3 flex items-center justify-between ${
          isRush ? 'bg-red-900/50' : 'bg-gray-900'
        }`}
      >
        <div className="flex items-center gap-3">
          <span className="text-4xl font-black text-white">#{order.orderNumber}</span>
          {order.tableNumber && (
            <span className="bg-gray-800 px-3 py-1 rounded text-xl text-gray-300 font-bold">
              T{order.tableNumber}
            </span>
          )}
          {isRush && (
            <span className="bg-red-600 text-white px-3 py-1 rounded text-sm font-black uppercase tracking-wider animate-pulse">
              RUSH
            </span>
          )}
        </div>
        <span className={`text-2xl font-mono font-bold ${URGENCY_TIMER[urgency]}`}>
          {elapsed}
        </span>
      </div>

      {/* Items */}
      <div className="p-3 space-y-2">
        {order.items.map((item) => (
          <div
            key={item.id}
            className={`flex items-center gap-3 px-3 py-2 rounded ${
              item.status === 'ready'
                ? 'bg-emerald-900/30'
                : item.status === 'preparing'
                ? 'bg-amber-900/20'
                : 'bg-gray-900/50'
            }`}
          >
            <span className="text-2xl font-bold text-white">{item.quantity}x</span>
            <div className="flex-1 min-w-0">
              <p
                className={`text-2xl font-semibold truncate ${
                  item.status === 'ready'
                    ? 'text-emerald-400 line-through'
                    : item.status === 'preparing'
                    ? 'text-amber-300'
                    : 'text-white'
                }`}
              >
                {item.productName}
              </p>
              {item.modifiers && item.modifiers.length > 0 && (
                <p className="text-lg text-gray-400">{item.modifiers.join(', ')}</p>
              )}
              {item.notes && <p className="text-lg text-amber-400 mt-1">{item.notes}</p>}
            </div>
            <span
              className={`text-sm px-2 py-1 rounded font-bold uppercase ${
                item.status === 'ready'
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : item.status === 'preparing'
                  ? 'bg-amber-500/20 text-amber-400'
                  : 'bg-gray-800 text-gray-500'
              }`}
            >
              {item.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function KdsTvLayout({
  orders,
  stationName,
  columns = 3,
  scrollInterval = 8,
  isConnected,
  targetTatMinutes,
}: KdsTvLayoutProps) {
  const [currentPage, setCurrentPage] = useState(0);
  const [clock, setClock] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  // Fullscreen on mount
  useEffect(() => {
    const el = document.documentElement;
    if (el.requestFullscreen && !document.fullscreenElement) {
      el.requestFullscreen().catch(() => {
        // Fullscreen may be blocked by browser policy
      });
    }
  }, []);

  // Clock
  useEffect(() => {
    function updateClock() {
      const now = new Date();
      setClock(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
    }
    updateClock();
    const id = setInterval(updateClock, 1000);
    return () => clearInterval(id);
  }, []);

  // Calculate pagination
  const ordersPerPage = columns * 2; // 2 rows
  const totalPages = Math.max(1, Math.ceil(orders.length / ordersPerPage));

  // Auto-scroll
  useEffect(() => {
    if (totalPages <= 1) {
      setCurrentPage(0);
      return;
    }
    const id = setInterval(() => {
      setCurrentPage((prev) => (prev + 1) % totalPages);
    }, scrollInterval * 1000);
    return () => clearInterval(id);
  }, [totalPages, scrollInterval]);

  // Reset page if out of bounds
  useEffect(() => {
    if (currentPage >= totalPages) {
      setCurrentPage(0);
    }
  }, [currentPage, totalPages]);

  const startIdx = currentPage * ordersPerPage;
  const visibleOrders = orders.slice(startIdx, startIdx + ordersPerPage);

  const gridCols =
    columns === 2 ? 'grid-cols-2' : columns === 4 ? 'grid-cols-4' : 'grid-cols-3';

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 bg-black text-white flex flex-col overflow-hidden"
      style={{ fontSize: '24px' }}
    >
      {/* Minimal header */}
      <div className="flex items-center justify-between px-6 py-3 bg-gray-950 border-b border-gray-800">
        <div className="flex items-center gap-4">
          <h1 className="text-3xl font-black tracking-tight">
            {stationName === 'all' ? 'All Stations' : stationName}
          </h1>
          {/* Connection status dot */}
          <span
            className={`w-3 h-3 rounded-full ${
              isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'
            }`}
          />
        </div>
        <div className="flex items-center gap-6">
          {totalPages > 1 && (
            <span className="text-lg text-gray-500">
              {currentPage + 1}/{totalPages}
            </span>
          )}
          <span className="text-2xl font-mono text-gray-300">{clock}</span>
        </div>
      </div>

      {/* Order grid */}
      <div className={`flex-1 p-4 grid ${gridCols} gap-4 auto-rows-fr overflow-hidden`}>
        {visibleOrders.map((order) => (
          <TvOrderCard key={order.id} order={order} targetTatMinutes={targetTatMinutes} />
        ))}
        {visibleOrders.length === 0 && (
          <div className="col-span-full flex items-center justify-center text-gray-600 text-3xl font-medium">
            No active orders
          </div>
        )}
      </div>
    </div>
  );
}
