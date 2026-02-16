'use client';

interface KhataSummaryCardsProps {
  totalOutstanding: number;
  borrowerCount: number;
  overdueCount: number;
  loading?: boolean;
}

export default function KhataSummaryCards({
  totalOutstanding,
  borrowerCount,
  overdueCount,
  loading = false,
}: KhataSummaryCardsProps) {
  const cards = [
    {
      title: 'Total Outstanding',
      value: loading ? '...' : `₹${totalOutstanding.toLocaleString('en-IN')}`,
      icon: '₹',
      bg: 'bg-rose-500/10',
      text: 'text-rose-400',
      border: 'border-rose-500/20',
    },
    {
      title: 'Active Borrowers',
      value: loading ? '...' : borrowerCount,
      icon: '👥',
      bg: 'bg-amber-500/10',
      text: 'text-amber-400',
      border: 'border-amber-500/20',
    },
    {
      title: 'Overdue',
      value: loading ? '...' : overdueCount,
      icon: '⚠️',
      bg: 'bg-red-500/10',
      text: 'text-red-400',
      border: 'border-red-500/20',
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {cards.map((card) => (
        <div
          key={card.title}
          className={`bg-slate-800/50 border ${card.border} rounded-xl p-4`}
        >
          <div className="flex items-center justify-between mb-2">
            <p className="text-slate-400 text-xs font-medium">{card.title}</p>
            <div className={`p-1.5 rounded-lg ${card.bg}`}>
              <span className={`text-sm ${card.text}`}>{card.icon}</span>
            </div>
          </div>
          <p className="text-white text-2xl font-bold">{card.value}</p>
        </div>
      ))}
    </div>
  );
}
