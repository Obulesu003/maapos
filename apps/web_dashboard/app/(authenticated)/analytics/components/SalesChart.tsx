'use client';

import { useState } from 'react';

interface DataPoint {
  date: string;
  revenue: number;
  orders: number;
}

interface SalesChartProps {
  data: DataPoint[];
  title: string;
}

export default function SalesChart({ data, title }: SalesChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="bg-slate-800/50 border border-white/5 rounded-xl p-6 text-center">
        <p className="text-slate-400 text-sm">{title}</p>
        <p className="text-slate-500 text-xs mt-1">No data available</p>
      </div>
    );
  }

  const maxRevenue = Math.max(...data.map((d) => d.revenue), 1);
  const chartWidth = 600;
  const chartHeight = 200;
  const barWidth = Math.max(Math.min(chartWidth / data.length - 4, 40), 8);
  const padding = { top: 10, right: 10, bottom: 30, left: 10 };

  return (
    <div className="bg-slate-800/50 border border-white/5 rounded-xl p-4">
      <h3 className="text-white font-medium text-sm mb-3">{title}</h3>

      <div className="relative overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight + padding.bottom}`}
          className="w-full h-auto"
          preserveAspectRatio="xMidYMid meet"
        >
          {/* Grid lines */}
          {[0.25, 0.5, 0.75, 1].map((pct) => (
            <line
              key={pct}
              x1={padding.left}
              y1={padding.top + chartHeight * (1 - pct)}
              x2={chartWidth - padding.right}
              y2={padding.top + chartHeight * (1 - pct)}
              stroke="rgba(255,255,255,0.05)"
              strokeDasharray="4,4"
            />
          ))}

          {/* Bars */}
          {data.map((point, i) => {
            const barHeight = (point.revenue / maxRevenue) * chartHeight;
            const x = padding.left + (i * (chartWidth - padding.left - padding.right)) / data.length + 2;
            const y = padding.top + chartHeight - barHeight;
            const isHovered = hoveredIndex === i;

            return (
              <g key={i}>
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx={3}
                  fill={isHovered ? '#818cf8' : '#6366f1'}
                  opacity={isHovered ? 1 : 0.8}
                  onMouseEnter={() => setHoveredIndex(i)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  className="cursor-pointer transition-opacity"
                />
                {/* Date labels (show every Nth) */}
                {(i % Math.ceil(data.length / 7) === 0 || i === data.length - 1) && (
                  <text
                    x={x + barWidth / 2}
                    y={padding.top + chartHeight + 16}
                    textAnchor="middle"
                    fill="rgba(148,163,184,0.6)"
                    fontSize="9"
                  >
                    {new Date(point.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  </text>
                )}
              </g>
            );
          })}

          {/* Tooltip */}
          {hoveredIndex !== null && data[hoveredIndex] && (
            <g>
              <rect
                x={Math.min(
                  padding.left + (hoveredIndex * (chartWidth - padding.left - padding.right)) / data.length - 20,
                  chartWidth - 130,
                )}
                y={Math.max(padding.top, padding.top + chartHeight - (data[hoveredIndex].revenue / maxRevenue) * chartHeight - 50)}
                width={120}
                height={40}
                rx={6}
                fill="rgba(15,23,42,0.95)"
                stroke="rgba(255,255,255,0.1)"
              />
              <text
                x={Math.min(
                  padding.left + (hoveredIndex * (chartWidth - padding.left - padding.right)) / data.length + barWidth / 2 - 20,
                  chartWidth - 125,
                ) + 8}
                y={Math.max(padding.top, padding.top + chartHeight - (data[hoveredIndex].revenue / maxRevenue) * chartHeight - 50) + 16}
                fill="white"
                fontSize="11"
                fontWeight="bold"
              >
                ₹{data[hoveredIndex].revenue.toLocaleString('en-IN')}
              </text>
              <text
                x={Math.min(
                  padding.left + (hoveredIndex * (chartWidth - padding.left - padding.right)) / data.length + barWidth / 2 - 20,
                  chartWidth - 125,
                ) + 8}
                y={Math.max(padding.top, padding.top + chartHeight - (data[hoveredIndex].revenue / maxRevenue) * chartHeight - 50) + 32}
                fill="rgba(148,163,184,0.8)"
                fontSize="9"
              >
                {data[hoveredIndex].orders} orders
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
