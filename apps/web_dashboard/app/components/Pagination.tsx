'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, totalPages, total, onPageChange }: PaginationProps) {
  if (totalPages <= 1) return null;

  // Build page-window: up to 5 page buttons centered on current page
  const pageNumbers: number[] = Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
    if (totalPages <= 5) {
      return i + 1;
    } else if (page <= 3) {
      return i + 1;
    } else if (page >= totalPages - 2) {
      return totalPages - 4 + i;
    } else {
      return page - 2 + i;
    }
  });

  return (
    <div className="flex items-center justify-between mt-6">
      <p className="text-sm text-slate-500">
        Page {page} of {totalPages} &middot; {total.toLocaleString()} total
      </p>

      <div className="flex items-center gap-2">
        {/* Prev button */}
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="p-2 rounded-lg border border-white/10 bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          aria-label="Previous page"
        >
          <ChevronLeft size={18} />
        </button>

        {/* Page number buttons */}
        {pageNumbers.map((pageNum) => (
          <button
            key={pageNum}
            onClick={() => onPageChange(pageNum)}
            className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
              pageNum === page
                ? 'bg-indigo-600 text-white'
                : 'border border-white/10 bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'
            }`}
            aria-label={`Page ${pageNum}`}
            aria-current={pageNum === page ? 'page' : undefined}
          >
            {pageNum}
          </button>
        ))}

        {/* Next button */}
        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="p-2 rounded-lg border border-white/10 bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          aria-label="Next page"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}
