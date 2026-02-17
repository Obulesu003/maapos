'use client';

import type { KhataDashboardStats, KhataAgingBucket, KhataTopBorrower, KhataLedgerEntry } from '../khata-api';

interface DashboardTabProps {
  stats: KhataDashboardStats;
  aging: KhataAgingBucket[];
  topBorrowers: KhataTopBorrower[];
  recentEntries: KhataLedgerEntry[];
  loading: boolean;
}

const agingColors: Record<string, { bg: string; border: string; text: string }> = {
  '0-7 days':   { bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', text: 'text-emerald-400' },
  '7-30 days':  { bg: 'bg-yellow-500/10',  border: 'border-yellow-500/20',  text: 'text-yellow-400'  },
  '30-60 days': { bg: 'bg-orange-500/10',  border: 'border-orange-500/20',  text: 'text-orange-400'  },
  '60+ days':   { bg: 'bg-red-500/10',     border: 'border-red-500/20',     text: 'text-red-400'     },
};

const typeBadge: Record<string, { label: string; bg: string; text: string }> = {
  borrow:     { label: 'Borrow',     bg: 'bg-red-500/20',     text: 'text-red-400'     },
  payment:    { label: 'Payment',    bg: 'bg-emerald-500/20', text: 'text-emerald-400' },
  waiver:     { label: 'Waiver',     bg: 'bg-amber-500/20',   text: 'text-amber-400'   },
  adjustment: { label: 'Adjustment', bg: 'bg-blue-500/20',    text: 'text-blue-400'    },
};

function formatCurrency(n: number): string {
  return `₹${n.toLocaleString('en-IN')}`;
}

function formatDate(d: string): string {
  return new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function DashboardTab({
  stats,
  aging,
  topBorrowers,
  recentEntries,
  loading,
}: DashboardTabProps) {
  if (loading) {
    return (
      <div className="p-8 text-center">
        <p className="text-slate-400">Loading dashboard...</p>
      </div>
    );
  }

  // Summary cards
  const summaryCards = [
    {
      title: 'Total Outstanding',
      value: formatCurrency(stats.total_outstanding),
      bg: 'bg-rose-500/10',
      border: 'border-rose-500/20',
      text: 'text-rose-400',
    },
    {
      title: 'Active Borrowers',
      value: String(stats.borrower_count),
      bg: 'bg-amber-500/10',
      border: 'border-amber-500/20',
      text: 'text-amber-400',
    },
    {
      title: 'Overdue',
      value: String(stats.overdue_count),
      bg: 'bg-red-500/10',
      border: 'border-red-500/20',
      text: 'text-red-400',
    },
  ];

  // Ensure all 4 aging buckets are shown even if data is missing
  const allBuckets = ['0-7 days', '7-30 days', '30-60 days', '60+ days'];
  const agingMap = new Map(aging.map((b) => [b.label, b]));

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {summaryCards.map((card) => (
          <div
            key={card.title}
            className={`bg-slate-800/50 border ${card.border} rounded-xl p-4`}
          >
            <p className="text-slate-400 text-xs font-medium mb-2">{card.title}</p>
            <p className={`text-2xl font-bold ${card.text}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Aging Analysis */}
      <div>
        <h3 className="text-white font-semibold mb-3">Aging Analysis</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {allBuckets.map((label) => {
            const bucket = agingMap.get(label);
            const colors = agingColors[label] || agingColors['60+ days'];
            return (
              <div
                key={label}
                className={`${colors.bg} border ${colors.border} rounded-xl p-4`}
              >
                <p className={`text-xs font-medium ${colors.text} mb-2`}>{label}</p>
                <p className="text-white text-lg font-bold">
                  {bucket ? formatCurrency(bucket.totalAmount) : formatCurrency(0)}
                </p>
                <p className="text-slate-400 text-xs mt-1">
                  {bucket ? bucket.customerCount : 0} customer{bucket?.customerCount !== 1 ? 's' : ''}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Borrowers */}
      <div>
        <h3 className="text-white font-semibold mb-3">Top Borrowers</h3>
        <div className="bg-slate-800/50 border border-white/5 rounded-xl overflow-hidden">
          {topBorrowers.length === 0 ? (
            <p className="p-6 text-center text-slate-500 text-sm">No borrowers found</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/5">
                    <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">#</th>
                    <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">Name</th>
                    <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">Phone</th>
                    <th className="text-right text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">Outstanding</th>
                  </tr>
                </thead>
                <tbody>
                  {topBorrowers.map((b, i) => (
                    <tr key={b.customerId} className="border-b border-white/5 hover:bg-slate-700/30 transition-colors">
                      <td className="px-4 py-3 text-slate-500">{i + 1}</td>
                      <td className="px-4 py-3 text-white font-medium">{b.customerName}</td>
                      <td className="px-4 py-3 text-slate-400">{b.phone || '-'}</td>
                      <td className="px-4 py-3 text-right text-red-400 font-bold">
                        {formatCurrency(b.outstandingAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div>
        <h3 className="text-white font-semibold mb-3">Recent Activity</h3>
        <div className="bg-slate-800/50 border border-white/5 rounded-xl overflow-hidden">
          {recentEntries.length === 0 ? (
            <p className="p-6 text-center text-slate-500 text-sm">No recent activity</p>
          ) : (
            <div className="divide-y divide-white/5">
              {recentEntries.map((entry) => {
                const badge = typeBadge[entry.type] || typeBadge.borrow;
                const isCredit = entry.type === 'borrow';
                return (
                  <div
                    key={entry.id}
                    className="px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-medium ${badge.bg} ${badge.text}`}
                        >
                          {badge.label}
                        </span>
                        <span className="text-white text-sm font-medium truncate">
                          {entry.customerName}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">{formatDate(entry.createdAt)}</p>
                    </div>
                    <p
                      className={`font-bold text-sm shrink-0 ${
                        isCredit ? 'text-red-400' : 'text-emerald-400'
                      }`}
                    >
                      {isCredit ? '+' : '-'}{formatCurrency(entry.amount)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
