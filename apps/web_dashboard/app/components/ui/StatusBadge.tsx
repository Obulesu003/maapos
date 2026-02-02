import React from 'react';

type BadgeType = 'success' | 'warning' | 'error' | 'neutral' | 'info';

interface StatusBadgeProps {
  type: BadgeType;
  children: React.ReactNode;
}

const styles: Record<BadgeType, string> = {
  success: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  warning: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
  error: 'bg-rose-500/10 text-rose-500 border-rose-500/20',
  neutral: 'bg-slate-700/50 text-slate-400 border-slate-600/50',
  info: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
};

export function StatusBadge({ type, children }: StatusBadgeProps) {
  return (
    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles[type]}`}>
      {children}
    </span>
  );
}
