'use client';

/**
 * Skeleton loading components for various UI elements
 */

export function SkeletonCard({ className = '' }: { className?: string }) {
  return (
    <div className={`bg-slate-800 rounded-xl p-4 animate-pulse ${className}`}>
      <div className="h-4 bg-slate-700 rounded w-3/4 mb-2"></div>
      <div className="h-3 bg-slate-700 rounded w-1/2"></div>
    </div>
  );
}

export function SkeletonTable({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden animate-pulse">
      <div className="bg-slate-800 p-4 flex gap-4">
        {Array.from({ length: cols }).map((_, i) => (
          <div key={i} className="h-4 bg-slate-700 rounded flex-1"></div>
        ))}
      </div>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="p-4 border-t border-slate-800 flex gap-4">
          {Array.from({ length: cols }).map((_, colIndex) => (
            <div key={colIndex} className="h-4 bg-slate-800 rounded flex-1"></div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function SkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-slate-800 rounded-xl aspect-square p-4 animate-pulse">
          <div className="w-12 h-12 bg-slate-700 rounded-lg mb-4"></div>
          <div className="h-4 bg-slate-700 rounded w-3/4 mb-2"></div>
          <div className="h-3 bg-slate-700 rounded w-1/2"></div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonProductGrid({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-slate-800 rounded-xl p-4 animate-pulse">
          <div className="aspect-square bg-slate-700 rounded-lg mb-3"></div>
          <div className="h-4 bg-slate-700 rounded w-3/4 mb-2"></div>
          <div className="h-3 bg-slate-700 rounded w-1/2 mb-2"></div>
          <div className="h-6 bg-slate-700 rounded w-1/3"></div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonOrderCard() {
  return (
    <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden animate-pulse">
      <div className="p-3 bg-slate-800 flex justify-between">
        <div className="h-6 bg-slate-700 rounded w-20"></div>
        <div className="h-6 bg-slate-700 rounded w-12"></div>
      </div>
      <div className="p-3 space-y-2">
        <div className="h-4 bg-slate-800 rounded w-full"></div>
        <div className="h-4 bg-slate-800 rounded w-3/4"></div>
        <div className="h-4 bg-slate-800 rounded w-1/2"></div>
      </div>
      <div className="p-3 border-t border-slate-800">
        <div className="h-10 bg-slate-700 rounded"></div>
      </div>
    </div>
  );
}

export function SkeletonStats({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-slate-900 border border-slate-800 rounded-xl p-4 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-slate-800 rounded-lg"></div>
            <div className="flex-1">
              <div className="h-3 bg-slate-800 rounded w-16 mb-2"></div>
              <div className="h-6 bg-slate-800 rounded w-20"></div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonTableGrid({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="aspect-square bg-slate-800 rounded-xl animate-pulse flex items-center justify-center">
          <div className="w-8 h-8 bg-slate-700 rounded"></div>
        </div>
      ))}
    </div>
  );
}

// Generic loading spinner
export function LoadingSpinner({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const sizeClasses = {
    sm: 'h-6 w-6',
    md: 'h-12 w-12',
    lg: 'h-16 w-16',
  };

  return (
    <div className="flex items-center justify-center p-8">
      <div className={`animate-spin rounded-full border-t-2 border-b-2 border-indigo-500 ${sizeClasses[size]}`}></div>
    </div>
  );
}

// Full page loading state
export function PageLoader({ message = 'Loading...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500 mb-4"></div>
      <p className="text-slate-400">{message}</p>
    </div>
  );
}

// Error state component
export function ErrorState({ 
  message = 'Something went wrong', 
  onRetry 
}: { 
  message?: string; 
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="w-16 h-16 rounded-full bg-red-500/20 flex items-center justify-center mb-4">
        <span className="text-3xl">⚠️</span>
      </div>
      <p className="text-lg text-red-400 mb-2">Error</p>
      <p className="text-slate-500 mb-4">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="px-4 py-2 bg-indigo-600 rounded-lg text-white hover:bg-indigo-500"
        >
          Try Again
        </button>
      )}
    </div>
  );
}

// Empty state component
export function EmptyState({ 
  icon = '📭', 
  title = 'No data', 
  message = 'Nothing to display' 
}: { 
  icon?: string; 
  title?: string; 
  message?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <span className="text-5xl mb-4">{icon}</span>
      <p className="text-lg text-white mb-2">{title}</p>
      <p className="text-slate-500">{message}</p>
    </div>
  );
}
