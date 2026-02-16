import { Skeleton } from '../components/ui/Skeleton';

export default function AuthenticatedLoading() {
  return (
    <div className="p-6 min-h-screen bg-slate-950" role="status" aria-label="Loading dashboard">
      {/* Header skeleton */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-32" />
        </div>
        <Skeleton className="h-10 w-32 rounded-lg" />
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-slate-900 border border-slate-800 rounded-xl p-4 animate-pulse">
            <Skeleton className="h-3 w-16 mb-2" />
            <Skeleton className="h-6 w-20" />
          </div>
        ))}
      </div>

      {/* Content area */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 p-6">
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>

      <span className="sr-only">Loading dashboard, please wait...</span>
    </div>
  );
}
