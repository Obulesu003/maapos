import { Skeleton } from '../../components/ui/Skeleton';
import { CardGridSkeleton } from '../../components/ui/CardGridSkeleton';

export default function PosLoading() {
  return (
    <div className="flex h-screen bg-slate-950" role="status" aria-label="Loading POS">
      {/* Menu grid area */}
      <div className="flex-1 flex flex-col p-3">
        {/* Search bar skeleton */}
        <div className="flex gap-2 mb-3">
          <Skeleton className="h-8 flex-1 rounded-lg" />
          <Skeleton className="h-8 w-24 rounded-lg" />
        </div>

        {/* Category chips */}
        <div className="flex gap-1.5 mb-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-7 w-16 rounded-lg" />
          ))}
        </div>

        {/* Product grid */}
        <CardGridSkeleton count={12} />
      </div>

      {/* Cart sidebar */}
      <div className="w-80 bg-slate-900 border-l border-slate-800 p-4 animate-pulse">
        <Skeleton className="h-6 w-24 mb-4" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex gap-3 mb-3">
            <Skeleton className="h-10 w-10 rounded" />
            <div className="flex-1">
              <Skeleton className="h-3 w-24 mb-1" />
              <Skeleton className="h-3 w-16" />
            </div>
          </div>
        ))}
        <div className="mt-auto pt-4 border-t border-slate-800">
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      </div>

      <span className="sr-only">Loading POS system, please wait...</span>
    </div>
  );
}
