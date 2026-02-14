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
  onPrint?: (orderId: string) => void;
}

// Shared timer logic - now passed as prop
function getElapsed(createdAt: string, now: number) {
  const diffMs = now - new Date(createdAt).getTime();
  const totalSec = Math.max(0, Math.floor(diffMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getUrgency(createdAt: string, targetTatMinutes: number, now: number): 'green' | 'yellow' | 'red' {
  const diffMs = now - new Date(createdAt).getTime();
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

// ... imports ...

export default function KdsOrderCard({
  order,
  isSelected,
  selectedItemIndex,
  targetTatMinutes,
  now, // Shared timestamp
  onBumpItem,
  onBumpOrder,
  onPrint,
}: KdsOrderCardProps & { now: number }) {
  const elapsed = getElapsed(order.createdAt, now);
  const urgency = getUrgency(order.createdAt, targetTatMinutes, now);
  const cardRef = useRef<HTMLDivElement>(null);
  const pointerStart = useRef<{ x: number } | null>(null);

  // Scroll into view when selected
  useEffect(() => {
    if (isSelected && cardRef.current) {
      cardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [isSelected]);

  const isRush = order.priority === 'rush';
  
  // Workflow Logic
  const allItems = order.items;
  const pendingCount = allItems.filter(i => i.status === 'pending').length;
  const preparingCount = allItems.filter(i => i.status === 'preparing').length;
  const readyCount = allItems.filter(i => i.status === 'ready').length;

  // Order State
  const isIncoming = pendingCount > 0 && preparingCount === 0 && readyCount === 0;
  const isWorking = preparingCount > 0 || (pendingCount > 0 && readyCount > 0); // Mixed state = working
  const isready = pendingCount === 0 && preparingCount === 0 && readyCount > 0;
  
  // Card Style based on State
  let borderStyle = URGENCY_STYLES[urgency];
  let bgStyle = 'bg-slate-900/80';
  
  if (isIncoming) {
      borderStyle = 'border-indigo-500/60 border-dashed animate-pulse'; // Blink for attention
      bgStyle = 'bg-indigo-950/30';
  } else if (isready) {
      borderStyle = 'border-emerald-500';
      bgStyle = 'bg-emerald-950/30';
  } else if (order.status === 'served') {
      borderStyle = 'border-slate-700 opacity-50';
      bgStyle = 'bg-slate-900/50';
  } else if (order.status === 'cancelled') {
      borderStyle = 'border-red-900 opacity-75';
      bgStyle = 'bg-red-950/20 grayscale';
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
      className={`${bgStyle} backdrop-blur-sm rounded-xl border-2 overflow-hidden transition-all ${
        isRush ? 'border-red-500 shadow-lg shadow-red-500/20' : borderStyle
      } ${isSelected ? 'ring-2 ring-indigo-500 ring-offset-2 ring-offset-slate-950' : ''}`}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      {/* Header */}
      <div
        className={`px-2 py-1.5 flex items-center justify-between ${
          isRush ? 'bg-red-500/20' : isIncoming ? 'bg-indigo-500/20' : isready ? 'bg-emerald-500/20' : 'bg-slate-800/60'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <span className="text-lg font-bold text-white">#{order.orderNumber}</span>
          {order.tableNumber && (
            <span className="bg-slate-700/80 px-1.5 py-0.5 rounded text-[10px] text-slate-300">
              T{order.tableNumber}
            </span>
          )}
           {isIncoming && (
             <span className="bg-indigo-500 text-white px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider">
               NEW
             </span>
           )}
          {isRush && (
            <span className="bg-red-500 text-white px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider animate-pulse">
              RUSH
            </span>
          )}
          {order.status === 'cancelled' && (
            <span className="bg-red-900 text-red-200 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider">
              CANCELLED
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
            {onPrint && (
                <button 
                    onClick={(e) => { e.stopPropagation(); onPrint(order.id); }}
                    className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-white/80 transition-colors"
                    title="Print KOT"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                </button>
            )}
            <span className={`text-sm font-mono font-bold ${TIMER_COLORS[urgency]}`}>{elapsed}</span>
        </div>
      </div>

      {/* Items */}
      <div className="p-1.5 space-y-0.5">
        {order.items.map((item, idx) => (
          <KdsItemRow
            key={item.id}
            item={item}
            isSelected={isSelected && idx === selectedItemIndex}
            onCycleStatus={() => onBumpItem(order.id, item.id)}
          />
        ))}
      </div>

      {/* Actions */}
      <div className="px-1.5 pb-1.5">
         {isIncoming ? (
            <button
               onClick={() => onBumpOrder(order.id)} // Will start all items
               className="w-full py-3 rounded-lg font-bold text-sm bg-indigo-600 text-white hover:bg-indigo-500 active:scale-[0.98] shadow-lg shadow-indigo-500/20"
               aria-label={`Start order ${order.orderNumber}`}
            >
               Start Checklist
            </button>
         ) : isready ? (
            <button
               onClick={() => onBumpOrder(order.id)} // Will archive
               className="w-full py-3 rounded-lg font-bold text-sm bg-emerald-600 text-white hover:bg-emerald-500 active:scale-[0.98] shadow-lg shadow-emerald-500/20"
               aria-label={`Complete order ${order.orderNumber}`}
            >
               Bump (Ready)
            </button>
         ) : (
            <button
               onClick={() => onBumpOrder(order.id)} // Mark all pending/prep as ready
               className="w-full py-2 rounded-lg font-bold text-sm bg-slate-700 text-slate-200 hover:bg-slate-600 active:scale-[0.98]"
            >
               Mark All Ready
            </button>
         )}
      </div>
    </div>
  );
}
