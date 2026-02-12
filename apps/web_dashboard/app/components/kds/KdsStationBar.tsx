'use client';

import type { KitchenStation } from '../../lib/api';

interface KdsStationBarProps {
  stations: KitchenStation[];
  selected: string;
  onSelect: (stationName: string) => void;
}

export default function KdsStationBar({ stations, selected, onSelect }: KdsStationBarProps) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-slate-700">
      <button
        onClick={() => onSelect('all')}
        className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-all ${
          selected === 'all'
            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/25'
            : 'bg-slate-800/60 text-slate-400 hover:bg-slate-700 hover:text-white backdrop-blur-sm'
        }`}
      >
        All Stations
      </button>
      {stations.map((station) => (
        <button
          key={station.id}
          onClick={() => onSelect(station.name)}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-all ${
            selected === station.name
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/25'
              : 'bg-slate-800/60 text-slate-400 hover:bg-slate-700 hover:text-white backdrop-blur-sm'
          }`}
        >
          {station.emoji && <span>{station.emoji}</span>}
          {station.name}
        </button>
      ))}
      
      {/* Unassigned Station */}
      <button
        onClick={() => onSelect('unassigned')}
        className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-all ${
          selected === 'unassigned'
            ? 'bg-amber-600 text-white shadow-lg shadow-amber-500/25'
            : 'bg-slate-800/60 text-slate-400 hover:bg-slate-700 hover:text-white backdrop-blur-sm'
        }`}
      >
        <span>⚠️</span>
        Others
      </button>
    </div>
  );
}
