'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import type { KdsOrder } from '../../lib/kds-types';
import type { KitchenStation } from '../../lib/api';

interface KdsTabletLayoutProps {
  orders: KdsOrder[];
  stations: KitchenStation[];
  selectedStation: string;
  onSelectStation: (station: string) => void;
  isConnected: boolean;
  targetTatMinutes: number;
  onBumpItem: (orderId: string, itemId: string) => void;
  onBumpOrder: (orderId: string) => void;
  onRefresh: () => void;
  onPrint?: (orderId: string) => void;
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
  green: 'border-emerald-500/40',
  yellow: 'border-amber-500/60',
  red: 'border-red-500',
};

const URGENCY_TIMER: Record<string, string> = {
  green: 'text-emerald-400',
  yellow: 'text-amber-400',
  red: 'text-red-400',
};

function TabletOrderCard({
  order,
  targetTatMinutes,
  onBumpItem,
  onBumpOrder,
  onPrint,
}: {
  order: KdsOrder;
  targetTatMinutes: number;
  onBumpItem: (orderId: string, itemId: string) => void;
  onBumpOrder: (orderId: string) => void;
  onPrint?: (orderId: string) => void;
}) {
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
  const pendingItems = order.items.filter((i) => i.status !== 'ready');
  const allReady = pendingItems.length === 0;

  return (
    <div
      className={`bg-slate-900/80 backdrop-blur-sm rounded-xl border-2 overflow-hidden ${
        isRush ? 'border-red-500 shadow-lg shadow-red-500/20' : URGENCY_BORDER[urgency]
      }`}
    >
      {/* Header */}
      <div
        className={`px-4 py-3 flex items-center justify-between ${
          isRush ? 'bg-red-500/20' : 'bg-slate-800/60'
        }`}
      >
        <div className="flex items-center gap-3">
          <span className="text-2xl font-bold text-white">#{order.orderNumber}</span>
          {order.tableNumber && (
            <span className="bg-slate-700/80 px-2 py-1 rounded text-sm text-slate-300 font-medium">
              T{order.tableNumber}
            </span>
          )}
          {isRush && (
            <span className="bg-red-500 text-white px-2 py-1 rounded text-xs font-bold uppercase tracking-wider animate-pulse">
              RUSH
            </span>
          )}
        </div>
        <div className="flex items-center gap-4">
             {onPrint && (
                <button 
                    onClick={(e) => { e.stopPropagation(); onPrint(order.id); }}
                    className="p-2 rounded bg-white/10 hover:bg-white/20 text-white/80 transition-colors"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                </button>
            )}
            <span className={`text-lg font-mono font-bold ${URGENCY_TIMER[urgency]}`}>
            {elapsed}
            </span>
        </div>
      </div>

      {/* Items - larger touch targets */}
      <div className="p-3 space-y-2">
        {order.items.map((item) => (
          <button
            key={item.id}
            onClick={() => onBumpItem(order.id, item.id)}
            className={`w-full flex items-center gap-3 p-3 rounded-lg transition-all active:scale-[0.98] min-h-[48px] text-left ${
              item.status === 'ready'
                ? 'bg-emerald-900/30 border-l-4 border-emerald-500'
                : item.status === 'preparing'
                ? 'bg-amber-900/30 border-l-4 border-amber-500'
                : 'bg-slate-800/80'
            }`}
          >
            <span
              className={`text-lg font-bold min-w-[40px] ${
                item.status === 'ready'
                  ? 'text-emerald-400'
                  : item.status === 'preparing'
                  ? 'text-amber-400'
                  : 'text-white'
              }`}
            >
              {item.quantity}x
            </span>
            <div className="flex-1 min-w-0">
              <p
                className={`text-lg font-medium truncate ${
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
                <p className="text-sm text-slate-400">{item.modifiers.join(', ')}</p>
              )}
              {item.notes && <p className="text-sm text-amber-400 mt-0.5">{item.notes}</p>}
            </div>
            <span
              className={`text-xs px-2 py-1 rounded font-bold uppercase ${
                item.status === 'ready'
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : item.status === 'preparing'
                  ? 'bg-amber-500/20 text-amber-400'
                  : 'bg-slate-700 text-slate-400'
              }`}
            >
              {item.status}
            </span>
          </button>
        ))}
      </div>

      {/* Large bump button */}
      <div className="px-3 pb-3">
        <button
          onClick={() => onBumpOrder(order.id)}
          disabled={allReady}
          className={`w-full py-4 rounded-xl font-bold text-lg transition-all min-h-[48px] ${
            allReady
              ? 'bg-emerald-600/30 text-emerald-400 cursor-default'
              : 'bg-indigo-600 text-white hover:bg-indigo-500 active:scale-[0.98]'
          }`}
        >
          {allReady ? 'Complete' : `Bump All (${pendingItems.length})`}
        </button>
      </div>
    </div>
  );
}

export default function KdsTabletLayout({
  orders,
  stations,
  selectedStation,
  onSelectStation,
  isConnected,
  targetTatMinutes,
  onBumpItem,
  onBumpOrder,
  onRefresh,
  onPrint,
}: KdsTabletLayoutProps) {
  const [isPulling, setIsPulling] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const touchStartY = useRef(0);
  const contentRef = useRef<HTMLDivElement>(null);
  const PULL_THRESHOLD = 80;

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (contentRef.current && contentRef.current.scrollTop === 0) {
      touchStartY.current = e.touches[0].clientY;
    }
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (touchStartY.current === 0) return;
    const dy = e.touches[0].clientY - touchStartY.current;
    if (dy > 0 && contentRef.current && contentRef.current.scrollTop === 0) {
      setPullDistance(Math.min(dy, 150));
      setIsPulling(dy > PULL_THRESHOLD);
    }
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (isPulling) {
      onRefresh();
    }
    setPullDistance(0);
    setIsPulling(false);
    touchStartY.current = 0;
  }, [isPulling, onRefresh]);

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      {/* Simplified header - no keyboard shortcut hints */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-white">Kitchen Display</h1>
          <span
            className={`w-3 h-3 rounded-full ${
              isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'
            }`}
          />
        </div>
        <span className="text-slate-400 text-sm">
          {orders.length} order{orders.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Persistent station selector bar - horizontal scroll */}
      <div className="flex gap-2 px-4 py-3 overflow-x-auto bg-slate-900/50 border-b border-slate-800 scrollbar-none">
        <button
          onClick={() => onSelectStation('all')}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl font-medium whitespace-nowrap transition-all min-h-[48px] ${
            selectedStation === 'all'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/25'
              : 'bg-slate-800/60 text-slate-400 active:bg-slate-700'
          }`}
        >
          All Stations
        </button>
        {stations.map((station) => (
          <button
            key={station.id}
            onClick={() => onSelectStation(station.name)}
            className={`flex items-center gap-2 px-5 py-3 rounded-xl font-medium whitespace-nowrap transition-all min-h-[48px] ${
              selectedStation === station.name
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/25'
                : 'bg-slate-800/60 text-slate-400 active:bg-slate-700'
            }`}
          >
            {station.emoji && <span className="text-lg">{station.emoji}</span>}
            {station.name}
          </button>
        ))}
      </div>

      {/* Pull-to-refresh indicator */}
      {pullDistance > 0 && (
        <div
          className="flex items-center justify-center text-slate-400 transition-all"
          style={{ height: pullDistance / 2 }}
        >
          {isPulling ? 'Release to refresh' : 'Pull to refresh'}
        </div>
      )}

      {/* Order grid - touch-optimized */}
      <div
        ref={contentRef}
        className="flex-1 overflow-y-auto p-4"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {orders.map((order) => (
            <TabletOrderCard
              key={order.id}
              order={order}
              targetTatMinutes={targetTatMinutes}
              onBumpItem={onBumpItem}
              onBumpOrder={onBumpOrder}
              onPrint={onPrint}
            />
          ))}
        </div>
        {orders.length === 0 && (
          <div className="flex items-center justify-center h-64 text-slate-600 text-xl">
            No active orders
          </div>
        )}
      </div>
    </div>
  );
}
