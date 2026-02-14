'use client';

import { useRef } from 'react';
import type { KdsOrderItem } from '../../lib/kds-types';

interface KdsItemRowProps {
  item: KdsOrderItem;
  isSelected: boolean;
  onCycleStatus: () => void;
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-slate-800/80',
  preparing: 'bg-amber-900/30 border-l-2 border-amber-500',
  ready: 'bg-emerald-900/30 border-l-2 border-emerald-500',
  bumped: 'bg-slate-800/30 opacity-50',
  served: 'bg-slate-800/10 opacity-30',
};

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  preparing: 'Preparing',
  ready: 'Ready',
  bumped: 'Bumped',
  served: 'Served',
};

export default function KdsItemRow({ item, isSelected, onCycleStatus }: KdsItemRowProps) {
  const pointerStart = useRef<{ x: number; y: number } | null>(null);

  function handlePointerDown(e: React.PointerEvent) {
    pointerStart.current = { x: e.clientX, y: e.clientY };
  }

  function handlePointerUp(e: React.PointerEvent) {
    if (!pointerStart.current) return;
    const dx = e.clientX - pointerStart.current.x;
    pointerStart.current = null;
    // Swipe right to bump
    if (dx > 50) {
      onCycleStatus();
    }
  }

  return (
    <div
      className={`flex items-center gap-2 p-1.5 rounded-md transition-all cursor-pointer select-none ${STATUS_COLORS[item.status]} ${
        isSelected ? 'ring-1 ring-indigo-500' : ''
      }`}
      onClick={onCycleStatus}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      <span
        className={`text-sm font-bold ${
          item.status === 'ready' ? 'text-emerald-400' : item.status === 'preparing' ? 'text-amber-400' : 'text-white'
        }`}
      >
        {item.quantity}x
      </span>
      <div className="flex-1 min-w-0">
        <p
          className={`font-medium leading-tight ${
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
          <p className="text-xs text-slate-500 leading-tight mt-0.5">{item.modifiers.join(', ')}</p>
        )}
        {item.notes && <p className="text-xs text-amber-400 leading-tight mt-0.5">{item.notes}</p>}
      </div>
      <span
        className={`text-[10px] px-1.5 py-0.5 rounded font-semibold uppercase tracking-wider ${
          item.status === 'ready'
            ? 'bg-emerald-500/20 text-emerald-400'
            : item.status === 'preparing'
            ? 'bg-amber-500/20 text-amber-400'
            : 'bg-slate-700 text-slate-400'
        }`}
      >
        {STATUS_LABELS[item.status]}
      </span>
    </div>
  );
}
