'use client';

import { RefreshCw, Maximize, History, Volume2, VolumeX, ListOrdered, Settings, LogOut, User, Shield, Eye } from 'lucide-react';
import type { KdsSession } from '../../lib/kds-auth';

interface KdsHeaderProps {
  isConnected: boolean;
  orderCount: number;
  session: KdsSession | null;
  onLogout: () => void;
  onRefresh: () => void;
  onToggleFullscreen: () => void;
  onToggleRecall: () => void;
  isRecallOpen: boolean;
  onToggleSound: () => void;
  isSoundEnabled: boolean;
  onToggleAllDay: () => void;
  isAllDayOpen: boolean;
  onToggleSettings: () => void;
  isSettingsOpen: boolean;
}

export default function KdsHeader({
  isConnected,
  orderCount,
  session,
  onLogout,
  onRefresh,
  onToggleFullscreen,
  onToggleRecall,
  isRecallOpen,
  onToggleSound,
  isSoundEnabled,
  onToggleAllDay,
  isAllDayOpen,
  onToggleSettings,
  isSettingsOpen,
}: KdsHeaderProps) {
  const getRoleIcon = (role: string) => {
    if (role === 'admin') return <Shield className="w-4 h-4" />;
    if (role === 'expo') return <Eye className="w-4 h-4" />;
    return <User className="w-4 h-4" />;
  };

  const getRoleBadge = (role: string) => {
    if (role === 'admin') return 'bg-purple-600';
    if (role === 'expo') return 'bg-blue-600';
    return 'bg-green-600';
  };

  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-4">
        <h1 className="text-2xl font-bold text-white">Kitchen Display System</h1>

        {/* Station Info */}
        {session && (
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg ${getRoleBadge(session.role)}`}>
            {getRoleIcon(session.role)}
            <span className="text-white text-sm font-medium">{session.stationName}</span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
          <span className="text-sm text-slate-400">
            {isConnected ? 'Live' : 'Disconnected'}
          </span>
        </div>
        <div className="bg-slate-800 px-3 py-1 rounded-lg">
          <span className="text-slate-400 text-sm">{orderCount} Active</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={onToggleSettings}
          className={`p-2 rounded-lg transition-colors ${
            isSettingsOpen
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
          }`}
          title="Settings (S)"
        >
          <Settings className="w-5 h-5" />
        </button>

        <button
          onClick={onToggleAllDay}
          className={`p-2 rounded-lg transition-colors ${
            isAllDayOpen
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
          }`}
          title="All Day (A)"
        >
          <ListOrdered className="w-5 h-5" />
        </button>

        <button
          onClick={onToggleSound}
          className={`p-2 rounded-lg transition-colors ${
            isSoundEnabled
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
          }`}
          title="Toggle Sound"
        >
          {isSoundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
        </button>

        <button
          onClick={onToggleRecall}
          className={`p-2 rounded-lg transition-colors ${
            isRecallOpen
              ? 'bg-amber-600 text-white'
              : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
          }`}
          title="Recall Orders (R)"
        >
          <History className="w-5 h-5" />
        </button>

        <button
          onClick={onRefresh}
          className="p-2 bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white rounded-lg transition-colors"
          title="Refresh"
        >
          <RefreshCw className="w-5 h-5" />
        </button>

        <button
          onClick={onToggleFullscreen}
          className="p-2 bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white rounded-lg transition-colors"
          title="Fullscreen (F)"
        >
          <Maximize className="w-5 h-5" />
        </button>

        <button
          onClick={onLogout}
          className="p-2 bg-red-900/50 text-red-400 hover:bg-red-900 hover:text-red-300 rounded-lg transition-colors border border-red-800/50"
          title="Logout"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
