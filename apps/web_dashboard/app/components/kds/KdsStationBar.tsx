'use client';

interface KitchenStation {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
  targetTatMinutes?: number;
}

interface KdsStationBarProps {
  stations: KitchenStation[];
  selected: string;
  onSelect: (station: string) => void;
}

export default function KdsStationBar({ stations, selected, onSelect }: KdsStationBarProps) {
  const allStations = [{ id: 'all', name: 'All Stations', isActive: true }, ...stations];

  return (
    <div className="flex gap-2 overflow-x-auto scrollbar-hide">
      {allStations.map((station) => (
        <button
          key={station.id}
          onClick={() => onSelect(station.name)}
          className={`px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-all ${
            selected === station.name || (selected === 'all' && station.name === 'All Stations')
              ? 'bg-indigo-600 text-white shadow-lg'
              : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
          }`}
        >
          {station.name}
        </button>
      ))}
    </div>
  );
}
