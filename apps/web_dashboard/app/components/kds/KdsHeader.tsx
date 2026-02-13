'use client';

interface KdsHeaderProps {
  isConnected: boolean;
  orderCount: number;
  onRefresh: () => void;
  onToggleFullscreen: () => void;
  onToggleRecall: () => void;
  isRecallOpen: boolean;
  onToggleSound: () => void;
  isSoundEnabled: boolean;
  onToggleAllDay: () => void;
  isAllDayOpen: boolean;
}

export default function KdsHeader({
  isConnected,
  orderCount,
  onRefresh,
  onToggleFullscreen,
  onToggleRecall,
  isRecallOpen,
  onToggleSound,
  isSoundEnabled,
  onToggleAllDay,
  isAllDayOpen,
}: KdsHeaderProps) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div>
        <h1 className="flex items-center gap-3 text-2xl font-bold text-white">
          Kitchen Display
          {isConnected ? (
            <span
              className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse"
              title="Connected"
            />
          ) : (
            <span className="w-3 h-3 rounded-full bg-red-500" title="Disconnected" />
          )}
        </h1>
        <p className="text-slate-400 text-sm mt-0.5">{orderCount} active order{orderCount !== 1 ? 's' : ''}</p>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={onToggleRecall}
          className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
            isRecallOpen
              ? 'bg-amber-600 text-white'
              : 'bg-slate-800/60 text-slate-300 hover:bg-slate-700 backdrop-blur-sm'
          }`}
          title="Recall panel (R)"
        >
          Recall
        </button>
        <button
          onClick={onRefresh}
          className="px-3 py-2 bg-slate-800/60 rounded-lg text-sm text-slate-300 hover:bg-slate-700 backdrop-blur-sm transition-all"
          title="Refresh orders"
        >
          Refresh
        </button>
        <button
          onClick={onToggleFullscreen}
          className="px-3 py-2 bg-slate-800/60 rounded-lg text-sm text-slate-300 hover:bg-slate-700 backdrop-blur-sm transition-all"
          title="Fullscreen (F)"
        >
          Fullscreen
        </button>
        <button
          onClick={onToggleSound}
          className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
            isSoundEnabled
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-800/60 text-slate-300 hover:bg-slate-700 backdrop-blur-sm'
          }`}
          title="Toggle Sound"
        >
          {isSoundEnabled ? '🔊' : '🔇'}
        </button>

        <div className="w-px h-6 bg-slate-700 mx-2"></div>

        <button
           onClick={onToggleAllDay}
           className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
             isAllDayOpen ? 'bg-indigo-600 text-white' : 'bg-slate-800/60 text-slate-300 hover:bg-slate-700'
           }`}
           title="All Day Counts"
        >
           📊 All Day
        </button>

        <a
           href="/kds-analytics"
           className="px-3 py-2 bg-slate-800/60 rounded-lg text-sm text-slate-300 hover:bg-slate-700 backdrop-blur-sm transition-all flex items-center gap-2"
           title="Analytics Dashboard"
        >
           <span>📈</span>
        </a>
      </div>
    </div>
  );
}
