'use client';

import { useRef } from 'react';
import type { KdsOrderItem } from '../../lib/kds-types';

interface KdsItemRowProps {
  item: KdsOrderItem;
  isSelected: boolean;
  onCycleStatus: () => void;
}

const STATUS_COLORS: Record<KdsOrderItem['status'], string> = {
  pending: 'bg-slate-800/80',
  preparing: 'bg-amber-900/30 border-l-2 border-amber-500',
  ready: 'bg-emerald-900/30 border-l-2 border-emerald-500',
};

const STATUS_LABELS: Record<KdsOrderItem['status'], string> = {
  pending: 'Pending',
  preparing: 'Preparing',
  ready: 'Ready',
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

  const isCompleted = item.status === 'ready';

  return (
    <div
      className={`flex items-center gap-3 p-2 rounded-lg transition-all cursor-pointer select-none ${STATUS_COLORS[item.status]} ${
        isSelected ? 'ring-1 ring-indigo-500' : ''
      }`}
      onClick={onCycleStatus}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      <span
        className={`text-base font-bold ${
          item.status === 'ready' ? 'text-emerald-400' : item.status === 'preparing' ? 'text-amber-400' : 'text-white'
        }`}
      >
        {item.quantity}x
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className={`font-medium truncate ${isCompleted ? 'text-slate-500 line-through' : 'text-slate-200'}`}>
            {item.productName}
          </span>
          {/* Unassigned Warning */}
          {item.station === 'unassigned' && (
             <span title="No Station Assigned" className="text-[10px] bg-amber-500/20 text-amber-500 px-1 rounded border border-amber-500/30">
               ⚠️
             </span>
          )}
        </div>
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
