'use client';

import { X, Monitor, Tv, Tablet, Eye } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface KdsSettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  currentMode: string;
  currentStation: string;
  currentColumns: number;
  stations: any[];
}

export default function KdsSettingsPanel({
  isOpen,
  onClose,
  currentMode,
  currentStation,
  currentColumns,
  stations,
}: KdsSettingsPanelProps) {
  const router = useRouter();

  if (!isOpen) return null;

  const modes = [
    { value: 'standard', label: 'Standard Grid', icon: Monitor, description: 'Multi-column responsive layout' },
    { value: 'tv', label: 'TV Mode', icon: Tv, description: 'Auto-scrolling read-only display' },
    { value: 'tablet', label: 'Tablet Mode', icon: Tablet, description: '2-column touch-optimized' },
    { value: 'expo', label: 'Expo Mode', icon: Eye, description: 'Ready orders only (pickup)' },
  ];

  const columnOptions = [2, 3, 4, 5, 6];

  const handleModeChange = (mode: string) => {
    const params = new URLSearchParams(window.location.search);
    params.set('mode', mode);
    router.push(`/kds-display?${params.toString()}`);
  };

  const handleStationChange = (station: string) => {
    const params = new URLSearchParams(window.location.search);
    params.set('station', station);
    router.push(`/kds-display?${params.toString()}`);
  };

  const handleColumnsChange = (columns: number) => {
    const params = new URLSearchParams(window.location.search);
    params.set('columns', columns.toString());
    router.push(`/kds-display?${params.toString()}`);
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 rounded-2xl shadow-2xl border border-slate-700 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-700">
          <h2 className="text-2xl font-bold text-white">KDS Settings</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-6 h-6 text-slate-400" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Display Mode */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-3">Display Mode</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {modes.map((mode) => {
                const Icon = mode.icon;
                const isActive = currentMode === mode.value;
                return (
                  <button
                    key={mode.value}
                    onClick={() => handleModeChange(mode.value)}
                    className={`p-4 rounded-xl border-2 transition-all text-left ${
                      isActive
                        ? 'border-indigo-500 bg-indigo-500/20'
                        : 'border-slate-700 bg-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Icon className={`w-6 h-6 mt-0.5 ${isActive ? 'text-indigo-400' : 'text-slate-400'}`} />
                      <div>
                        <div className={`font-semibold ${isActive ? 'text-white' : 'text-slate-300'}`}>
                          {mode.label}
                        </div>
                        <div className="text-sm text-slate-400 mt-1">{mode.description}</div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Station Selection */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-3">Station Filter</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              <button
                onClick={() => handleStationChange('all')}
                className={`px-4 py-3 rounded-lg font-medium transition-all ${
                  currentStation === 'all'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                }`}
              >
                All Stations
              </button>
              {stations.map((station) => (
                <button
                  key={station.id}
                  onClick={() => handleStationChange(station.name)}
                  className={`px-4 py-3 rounded-lg font-medium transition-all ${
                    currentStation === station.name
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                  }`}
                >
                  {station.name}
                </button>
              ))}
            </div>
          </div>

          {/* Columns (only for standard mode) */}
          {currentMode === 'standard' && (
            <div>
              <h3 className="text-lg font-semibold text-white mb-3">Grid Columns</h3>
              <div className="flex gap-2">
                {columnOptions.map((col) => (
                  <button
                    key={col}
                    onClick={() => handleColumnsChange(col)}
                    className={`px-6 py-3 rounded-lg font-medium transition-all ${
                      currentColumns === col
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                    }`}
                  >
                    {col}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Keyboard Shortcuts Reference */}
          <div className="border-t border-slate-700 pt-6">
            <h3 className="text-lg font-semibold text-white mb-3">Keyboard Shortcuts</h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="flex items-center gap-2">
                <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-slate-300 font-mono">
                  R
                </kbd>
                <span className="text-slate-400">Toggle Recall</span>
              </div>
              <div className="flex items-center gap-2">
                <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-slate-300 font-mono">
                  F
                </kbd>
                <span className="text-slate-400">Fullscreen</span>
              </div>
              <div className="flex items-center gap-2">
                <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-slate-300 font-mono">
                  ← →
                </kbd>
                <span className="text-slate-400">Navigate Orders</span>
              </div>
              <div className="flex items-center gap-2">
                <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-slate-300 font-mono">
                  ↑ ↓
                </kbd>
                <span className="text-slate-400">Navigate Items</span>
              </div>
              <div className="flex items-center gap-2">
                <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-slate-300 font-mono">
                  Space
                </kbd>
                <span className="text-slate-400">Bump Item</span>
              </div>
              <div className="flex items-center gap-2">
                <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-slate-300 font-mono">
                  Enter
                </kbd>
                <span className="text-slate-400">Bump Order</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-slate-700 bg-slate-800/50">
          <button
            onClick={onClose}
            className="w-full px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg transition-colors"
          >
            Close Settings
          </button>
        </div>
      </div>
    </div>
  );
}
