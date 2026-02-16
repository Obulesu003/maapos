'use client';

import { Skeleton } from './Skeleton';

interface ChartSkeletonProps {
  height?: string;
}

export function ChartSkeleton({ height = 'h-64' }: ChartSkeletonProps) {
  return (
    <div className="bg-slate-900 rounded-xl border border-slate-800 p-6" role="status" aria-label="Loading chart">
      <div className="flex items-center justify-between mb-4">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-20" />
      </div>
      <Skeleton className={`${height} w-full rounded-lg`} />
      <span className="sr-only">Loading chart data, please wait...</span>
    </div>
  );
}
