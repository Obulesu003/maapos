'use client';

import { Skeleton } from './Skeleton';

interface CardGridSkeletonProps {
  count?: number;
  columns?: string;
}

export function CardGridSkeleton({ count = 8, columns = 'grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4' }: CardGridSkeletonProps) {
  return (
    <div className={`grid ${columns} gap-3`} role="status" aria-label="Loading content">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-slate-900/40 border border-white/5 rounded-lg overflow-hidden animate-pulse">
          <div className="aspect-video bg-slate-800" />
          <div className="p-2 space-y-2">
            <Skeleton className="h-3 w-3/4" />
            <div className="flex justify-between items-center">
              <Skeleton className="h-4 w-12" />
              <Skeleton className="h-5 w-5 rounded-md" />
            </div>
          </div>
        </div>
      ))}
      <span className="sr-only">Loading content, please wait...</span>
    </div>
  );
}
