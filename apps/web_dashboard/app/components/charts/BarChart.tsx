'use client';

interface BarChartProps {
  data: { label: string; value: number; color?: string }[];
  height?: number;
  showValues?: boolean;
}

export default function BarChart({ data, height = 300, showValues = true }: BarChartProps) {
  const maxValue = Math.max(...data.map(d => d.value));
  
  return (
    <div style={{ height }} className="flex items-end gap-2 w-full">
      {data.map((item, i) => {
        const percent = (item.value / maxValue) * 100;
        return (
          <div key={i} className="flex-1 flex flex-col items-center group relative">
            {showValues && (
              <span className="mb-2 text-xs text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity absolute -top-6">
                {item.value}
              </span>
            )}
            <div 
              style={{ height: `${percent}%` }}
              className={`w-full rounded-t-sm transition-all duration-500 ${item.color || 'bg-indigo-600'} hover:opacity-80`}
            ></div>
            <span className="mt-2 text-xs text-slate-400 rotate-0 truncate w-full text-center">
              {item.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
