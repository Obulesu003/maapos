import { Skeleton } from '../../components/ui/Skeleton';
import { TableSkeleton } from '../../components/ui/TableSkeleton';

export default function AdminLoading() {
  return (
    <div className="p-6 min-h-screen bg-slate-950" role="status" aria-label="Loading admin panel">
      {/* Header skeleton */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="flex gap-3">
          <Skeleton className="h-10 w-28 rounded-lg" />
          <Skeleton className="h-10 w-28 rounded-lg" />
        </div>
      </div>

      {/* Filters skeleton */}
      <div className="flex gap-4 mb-6">
        <Skeleton className="h-10 flex-1 rounded-lg" />
        <Skeleton className="h-10 w-40 rounded-lg" />
      </div>

      {/* Table skeleton */}
      <TableSkeleton rows={6} columns={5} />

      <span className="sr-only">Loading admin panel, please wait...</span>
    </div>
  );
}
