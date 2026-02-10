'use client';

import { useState, useEffect, useRef } from 'react';
import type { KdsOrder } from '../../lib/kds-types';
import KdsItemRow from './KdsItemRow';

interface KdsOrderCardProps {
  order: KdsOrder;
  isSelected: boolean;
  selectedItemIndex: number;
  targetTatMinutes: number;
  onBumpItem: (orderId: string, itemId: string) => void;
  onBumpOrder: (orderId: string) => void;
}

function useElapsedTimer(createdAt: string) {
  const [elapsed, setElapsed] = useState('');

  useEffect(() => {
    function update() {
      const diffMs = Date.now() - new Date(createdAt).getTime();
      const totalSec = Math.max(0, Math.floor(diffMs / 1000));
      const mins = Math.floor(totalSec / 60);
      const secs = totalSec % 60;
      setElapsed(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
    }
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [createdAt]);

  return elapsed;
}

function getUrgency(createdAt: string, targetTatMinutes: number): 'green' | 'yellow' | 'red' {
  const diffMs = Date.now() - new Date(createdAt).getTime();
  const elapsedMin = diffMs / 60000;
  const ratio = targetTatMinutes > 0 ? elapsedMin / targetTatMinutes : 0;
  if (ratio < 0.5) return 'green';
  if (ratio <= 1) return 'yellow';
  return 'red';
}

const URGENCY_STYLES = {
  green: 'border-emerald-500/40',
  yellow: 'border-amber-500/60',
  red: 'border-red-500 animate-pulse',
};

const TIMER_COLORS = {
  green: 'text-emerald-400',
  yellow: 'text-amber-400',
  red: 'text-red-400',
};

export default function KdsOrderCard({
  order,
  isSelected,
  selectedItemIndex,
  targetTatMinutes,
  onBumpItem,
  onBumpOrder,
}: KdsOrderCardProps) {
  const elapsed = useElapsedTimer(order.createdAt);
  const [urgency, setUrgency] = useState<'green' | 'yellow' | 'red'>('green');
  const cardRef = useRef<HTMLDivElement>(null);
  const pointerStart = useRef<{ x: number } | null>(null);

  useEffect(() => {
    function tick() {
      setUrgency(getUrgency(order.createdAt, targetTatMinutes));
    }
    tick();
    const id = setInterval(tick, 5000);
    return () => clearInterval(id);
  }, [order.createdAt, targetTatMinutes]);

  // Scroll into view when selected
  useEffect(() => {
    if (isSelected && cardRef.current) {
      cardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [isSelected]);

  const isRush = order.priority === 'rush';
  const pendingItems = order.items.filter((i) => i.status !== 'ready');
  const allReady = pendingItems.length === 0;

  function handleCycleItem(itemId: string) {
    onBumpItem(order.id, itemId);
  }

  function handlePointerDown(e: React.PointerEvent) {
    pointerStart.current = { x: e.clientX };
  }

  function handlePointerUp(e: React.PointerEvent) {
    if (!pointerStart.current) return;
    const dx = e.clientX - pointerStart.current.x;
    pointerStart.current = null;
    if (dx > 50) {
      onBumpOrder(order.id);
    }
  }

  return (
    <div
      ref={cardRef}
      className={`bg-slate-900/80 backdrop-blur-sm rounded-xl border-2 overflow-hidden transition-all ${
        isRush ? 'border-red-500 shadow-lg shadow-red-500/20' : URGENCY_STYLES[urgency]
      } ${isSelected ? 'ring-2 ring-indigo-500 ring-offset-2 ring-offset-slate-950' : ''}`}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      {/* Header */}
      <div
        className={`px-3 py-2 flex items-center justify-between ${
          isRush ? 'bg-red-500/20' : 'bg-slate-800/60'
        }`}
      >
        <div className="flex items-center gap-2">
          <span className="text-xl font-bold text-white">#{order.orderNumber}</span>
          {order.tableNumber && (
            <span className="bg-slate-700/80 px-2 py-0.5 rounded text-xs text-slate-300">
              T{order.tableNumber}
            </span>
          )}
          {isRush && (
            <span className="bg-red-500 text-white px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider animate-pulse">
              RUSH
            </span>
          )}
        </div>
        <span className={`text-sm font-mono font-bold ${TIMER_COLORS[urgency]}`}>{elapsed}</span>
      </div>

      {/* Items */}
      <div className="p-2 space-y-1">
        {order.items.map((item, idx) => (
          <KdsItemRow
            key={item.id}
            item={item}
            isSelected={isSelected && idx === selectedItemIndex}
            onCycleStatus={() => handleCycleItem(item.id)}
          />
        ))}
      </div>

      {/* Bump All */}
      <div className="px-2 pb-2">
        <button
          onClick={() => onBumpOrder(order.id)}
          disabled={allReady}
          className={`w-full py-2 rounded-lg font-bold text-sm transition-all ${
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
