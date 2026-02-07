'use client';

import { useState } from 'react';

// Mock heatmap data: Day x Hour sales intensity
const heatmapData = [
  // Sunday to Saturday, 11AM to 10PM
  { day: 'Sun', hours: [2, 5, 8, 6, 3, 4, 7, 9, 8, 5, 3, 2] },
  { day: 'Mon', hours: [3, 6, 7, 5, 2, 4, 8, 10, 9, 6, 4, 2] },
  { day: 'Tue', hours: [4, 7, 9, 7, 3, 5, 9, 12, 10, 7, 4, 3] },
  { day: 'Wed', hours: [3, 6, 8, 6, 3, 5, 8, 11, 9, 6, 4, 2] },
  { day: 'Thu', hours: [4, 7, 10, 8, 4, 6, 10, 13, 11, 8, 5, 3] },
  { day: 'Fri', hours: [5, 9, 12, 10, 5, 8, 14, 18, 15, 10, 6, 4] },
  { day: 'Sat', hours: [6, 10, 15, 12, 6, 9, 16, 20, 18, 12, 8, 5] },
];

const hours = ['11AM', '12PM', '1PM', '2PM', '3PM', '4PM', '5PM', '6PM', '7PM', '8PM', '9PM', '10PM'];

function getHeatColor(value: number, max: number) {
  const intensity = value / max;
  if (intensity > 0.8) return 'bg-red-500';
  if (intensity > 0.6) return 'bg-orange-500';
  if (intensity > 0.4) return 'bg-yellow-500';
  if (intensity > 0.2) return 'bg-green-500';
  return 'bg-green-900';
}

export function SalesHeatmap() {
  const [hoveredCell, setHoveredCell] = useState<{ day: string; hour: string; value: number } | null>(null);
  const maxValue = Math.max(...heatmapData.flatMap(d => d.hours));

  return (
    <div className="bg-slate-800 rounded-xl p-6">
      <h3 className="text-lg font-semibold text-white mb-4">📅 Weekly Sales Heatmap</h3>
      <p className="text-sm text-slate-400 mb-4">Identify your peak hours to optimize staffing.</p>
      
      <div className="relative">
        {/* Hour Labels */}
        <div className="flex ml-12 mb-2">
          {hours.map(h => (
            <div key={h} className="flex-1 text-xs text-slate-400 text-center">{h}</div>
          ))}
        </div>

        {/* Heatmap Grid */}
        {heatmapData.map((row) => (
          <div key={row.day} className="flex items-center mb-1">
            <div className="w-12 text-sm text-slate-400 font-medium">{row.day}</div>
            <div className="flex flex-1 gap-1">
              {row.hours.map((value, i) => (
                <div
                  key={i}
                  className={`flex-1 h-8 rounded ${getHeatColor(value, maxValue)} transition-all cursor-pointer hover:scale-110 hover:z-10`}
                  onMouseEnter={() => setHoveredCell({ day: row.day, hour: hours[i], value })}
                  onMouseLeave={() => setHoveredCell(null)}
                />
              ))}
            </div>
          </div>
        ))}

        {/* Tooltip */}
        {hoveredCell && (
          <div className="absolute top-0 right-0 bg-slate-900 border border-slate-700 rounded-lg p-3 shadow-lg">
            <p className="text-white font-medium">{hoveredCell.day} @ {hoveredCell.hour}</p>
            <p className="text-green-400 text-lg font-bold">{hoveredCell.value} orders</p>
          </div>
        )}

        {/* Legend */}
        <div className="flex items-center gap-2 mt-4 justify-end">
          <span className="text-xs text-slate-400">Low</span>
          <div className="flex gap-1">
            <div className="w-4 h-4 bg-green-900 rounded" />
            <div className="w-4 h-4 bg-green-500 rounded" />
            <div className="w-4 h-4 bg-yellow-500 rounded" />
            <div className="w-4 h-4 bg-orange-500 rounded" />
            <div className="w-4 h-4 bg-red-500 rounded" />
          </div>
          <span className="text-xs text-slate-400">High</span>
        </div>
      </div>
    </div>
  );
}
