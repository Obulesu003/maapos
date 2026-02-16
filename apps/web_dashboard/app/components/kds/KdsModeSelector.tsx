'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Monitor, Tablet, Eye } from 'lucide-react';

type KdsMode = 'standard' | 'tv' | 'tablet' | 'expo';

export function useKdsModeParams() {
  const searchParams = useSearchParams();
  const mode = (searchParams.get('mode') as KdsMode) || 'standard';
  const station = searchParams.get('station') || 'all';
  const columns = parseInt(searchParams.get('columns') || '4');

  return { mode, station, columns };
}

interface KdsModeSelectorProps {
  currentMode: string;
}

export default function KdsModeSelector({ currentMode }: KdsModeSelectorProps) {
  const router = useRouter();

  const modes = [
    { id: 'standard', label: 'Standard', icon: Monitor },
    { id: 'tv', label: 'TV Mode', icon: Monitor },
    { id: 'tablet', label: 'Tablet', icon: Tablet },
    { id: 'expo', label: 'Expo', icon: Eye },
  ];

  function changeMode(mode: string) {
    router.push(`/kds-display?mode=${mode}`);
  }

  return (
    <div className="flex gap-1 bg-slate-800 p-1 rounded-lg">
      {modes.map((mode) => {
        const Icon = mode.icon;
        return (
          <button
            key={mode.id}
            onClick={() => changeMode(mode.id)}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all flex items-center gap-2 ${
              currentMode === mode.id
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-700'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span className="hidden sm:inline">{mode.label}</span>
          </button>
        );
      })}
    </div>
  );
}
