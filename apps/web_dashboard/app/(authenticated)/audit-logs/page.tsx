"use client";

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Shield,
  Search,
  Download,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Eye,
  X,
  Clock,
  Filter,
} from 'lucide-react';
import {
  getAuditLogs,
  exportAuditLogsToCSV,
  type AuditLogEntry,
  type AuditLogFilters,
  type AuditLogPage,
} from '../../lib/api-audit';

// ==========================================
// Constants
// ==========================================
const EVENT_TYPES = [
  'ORDER_CREATED', 'ORDER_UPDATED', 'ORDER_CANCELLED', 'ORDER_VOIDED', 'ORDER_RECALLED',
  'PAYMENT_PROCESSED', 'PAYMENT_REFUNDED',
  'PRODUCT_CREATED', 'PRODUCT_UPDATED', 'PRODUCT_DELETED', 'PRODUCT_BULK_UPDATED',
  'CUSTOMER_CREATED', 'CUSTOMER_UPDATED',
  'STAFF_LOGIN', 'STAFF_LOGOUT', 'STAFF_CREATED', 'STAFF_UPDATED',
  'SETTINGS_CHANGED',
  'SHIFT_OPENED', 'SHIFT_CLOSED',
  'STOCK_RESTOCKED', 'STOCK_ADJUSTED', 'WASTAGE_LOGGED',
];

const ENTITY_TYPES = ['order', 'payment', 'product', 'staff', 'customer', 'settings', 'shift', 'stock'];

const PAGE_SIZE = 50;
const AUTO_REFRESH_INTERVAL = 30_000; // 30 seconds

// ==========================================
// Color coding helpers
// ==========================================
function getActionColor(action: string): string {
  const a = action.toLowerCase();
  if (a === 'create' || a === 'created') return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
  if (a === 'update' || a === 'updated') return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
  if (a === 'delete' || a === 'deleted' || a === 'void' || a === 'voided') return 'bg-red-500/20 text-red-400 border-red-500/30';
  if (a === 'login' || a === 'logout') return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
  if (a === 'refund' || a === 'refunded') return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
  return 'bg-slate-500/20 text-slate-400 border-slate-500/30';
}

function getEventTypeColor(eventType: string): string {
  if (eventType.startsWith('ORDER_')) return 'text-cyan-400';
  if (eventType.startsWith('PAYMENT_')) return 'text-green-400';
  if (eventType.startsWith('PRODUCT_')) return 'text-purple-400';
  if (eventType.startsWith('STAFF_')) return 'text-amber-400';
  if (eventType.startsWith('CUSTOMER_')) return 'text-blue-400';
  if (eventType.startsWith('SETTINGS_')) return 'text-rose-400';
  if (eventType.startsWith('SHIFT_')) return 'text-indigo-400';
  if (eventType.startsWith('STOCK_') || eventType.startsWith('WASTAGE_')) return 'text-teal-400';
  return 'text-slate-400';
}

function formatDateTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  } catch {
    return isoString;
  }
}

function formatRelativeTime(isoString: string): string {
  try {
    const now = Date.now();
    const then = new Date(isoString).getTime();
    const diffMs = now - then;
    const diffSec = Math.floor(diffMs / 1000);
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    return `${diffDay}d ago`;
  } catch {
    return '';
  }
}

// ==========================================
// Detail Modal
// ==========================================
function DetailModal({ log, onClose }: { log: AuditLogEntry; onClose: () => void }) {
  const hasChanges = Object.keys(log.changes).length > 0;
  const hasMetadata = Object.keys(log.metadata).length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-slate-900 border border-white/10 rounded-2xl w-full max-w-2xl max-h-[80vh] overflow-y-auto m-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-white/10">
          <div>
            <h2 className="text-xl font-bold text-white">Audit Log Detail</h2>
            <p className="text-sm text-slate-400 mt-1">{log.id}</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white">
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {/* Overview */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Event Type</p>
              <p className={`font-mono text-sm ${getEventTypeColor(log.eventType)}`}>{log.eventType}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Action</p>
              <span className={`px-2 py-0.5 rounded text-xs font-medium border ${getActionColor(log.action)}`}>
                {log.action}
              </span>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Entity</p>
              <p className="text-sm text-white">{log.entityType}{log.entityId ? ` / ${log.entityId}` : ''}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Timestamp</p>
              <p className="text-sm text-white">{formatDateTime(log.createdAt)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Actor</p>
              <p className="text-sm text-white">{log.actorName || 'System'}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Role</p>
              <p className="text-sm text-white capitalize">{log.actorRole || '-'}</p>
            </div>
          </div>

          {/* Changes Diff */}
          {hasChanges && (
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">Changes</p>
              <div className="bg-slate-800/50 rounded-xl border border-white/5 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/5">
                      <th className="text-left px-4 py-2 text-slate-400 font-medium">Field</th>
                      <th className="text-left px-4 py-2 text-red-400 font-medium">Old</th>
                      <th className="text-left px-4 py-2 text-emerald-400 font-medium">New</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(log.changes).map(([field, change]) => (
                      <tr key={field} className="border-b border-white/5 last:border-0">
                        <td className="px-4 py-2 font-mono text-slate-300">{field}</td>
                        <td className="px-4 py-2 text-red-300">
                          {change.old !== null && change.old !== undefined
                            ? typeof change.old === 'object'
                              ? JSON.stringify(change.old)
                              : String(change.old)
                            : <span className="text-slate-600 italic">null</span>}
                        </td>
                        <td className="px-4 py-2 text-emerald-300">
                          {change.new !== null && change.new !== undefined
                            ? typeof change.new === 'object'
                              ? JSON.stringify(change.new)
                              : String(change.new)
                            : <span className="text-slate-600 italic">null</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Metadata */}
          {hasMetadata && (
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">Metadata</p>
              <pre className="bg-slate-800/50 rounded-xl border border-white/5 p-4 text-xs text-slate-300 overflow-x-auto whitespace-pre-wrap">
                {JSON.stringify(log.metadata, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// Main Page Component
// ==========================================
export default function AuditLogsPage() {
  const [data, setData] = useState<AuditLogPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Filter state
  const [filters, setFilters] = useState<AuditLogFilters>({
    page: 1,
    pageSize: PAGE_SIZE,
  });
  const [searchInput, setSearchInput] = useState('');

  // Fetch logs
  const fetchLogs = useCallback(async (currentFilters?: AuditLogFilters) => {
    try {
      setLoading(true);
      setError(null);
      const result = await getAuditLogs(currentFilters || filters);
      setData(result);
    } catch (err: any) {
      setError(err.message || 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  // Initial load and filter changes
  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchLogs();
    }, AUTO_REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [autoRefresh, fetchLogs]);

  // Handlers
  function handleSearch() {
    const newFilters = { ...filters, page: 1, search: searchInput || undefined };
    setFilters(newFilters);
  }

  function handleFilterChange(key: keyof AuditLogFilters, value: string) {
    const newFilters = { ...filters, page: 1, [key]: value || undefined };
    setFilters(newFilters);
  }

  function handleClearFilters() {
    setSearchInput('');
    setFilters({ page: 1, pageSize: PAGE_SIZE });
  }

  function handlePageChange(newPage: number) {
    setFilters({ ...filters, page: newPage });
  }

  function handleExport() {
    if (data?.logs) {
      exportAuditLogsToCSV(data.logs);
    }
  }

  const hasActiveFilters = !!(filters.eventType || filters.entityType || filters.actorId || filters.dateFrom || filters.dateTo || filters.search);

  return (
    <main className="min-h-screen p-6 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="p-2 rounded-xl border border-white/10 hover:bg-white/5 text-slate-400 hover:text-white transition-colors"
              aria-label="Back to dashboard"
            >
              <ArrowLeft size={20} />
            </Link>
            <div>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/10 flex items-center justify-center">
                  <Shield size={22} className="text-rose-400" />
                </div>
                <h1 className="text-3xl font-bold text-white">Audit Logs</h1>
              </div>
              <p className="text-slate-400 mt-1 ml-[52px]">
                Immutable record of all system mutations
                {data && <span className="text-slate-500"> &middot; {data.total.toLocaleString()} total entries</span>}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm transition-colors ${
                autoRefresh
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                  : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
              }`}
              title={autoRefresh ? 'Auto-refresh ON (30s)' : 'Auto-refresh OFF'}
            >
              <RefreshCw size={16} className={autoRefresh ? 'animate-spin-slow' : ''} />
              <span className="hidden sm:inline">{autoRefresh ? 'Live' : 'Paused'}</span>
            </button>
            <button
              onClick={() => fetchLogs()}
              className="flex items-center gap-2 px-3 py-2 rounded-xl border border-white/10 bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 text-sm transition-colors"
            >
              <RefreshCw size={16} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              onClick={handleExport}
              disabled={!data?.logs?.length}
              className="flex items-center gap-2 px-3 py-2 rounded-xl border border-white/10 bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 text-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Download size={16} />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="mb-6 space-y-4">
          {/* Search Row */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="Search events, entities, actors..."
                className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500/50 text-sm"
              />
            </div>
            <button
              onClick={handleSearch}
              className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-medium transition-colors"
            >
              Search
            </button>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm transition-colors ${
                showFilters || hasActiveFilters
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-400'
                  : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              <Filter size={16} />
              Filters
              {hasActiveFilters && (
                <span className="w-2 h-2 rounded-full bg-rose-400" />
              )}
            </button>
          </div>

          {/* Expanded Filters */}
          {showFilters && (
            <div className="p-4 bg-white/5 border border-white/10 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="text-xs text-slate-500 uppercase tracking-wider block mb-1">Event Type</label>
                <select
                  value={filters.eventType || ''}
                  onChange={(e) => handleFilterChange('eventType', e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/50"
                >
                  <option value="">All Events</option>
                  {EVENT_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500 uppercase tracking-wider block mb-1">Entity Type</label>
                <select
                  value={filters.entityType || ''}
                  onChange={(e) => handleFilterChange('entityType', e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/50"
                >
                  <option value="">All Entities</option>
                  {ENTITY_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500 uppercase tracking-wider block mb-1">Date From</label>
                <input
                  type="date"
                  value={filters.dateFrom || ''}
                  onChange={(e) => handleFilterChange('dateFrom', e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/50"
                />
              </div>
              <div>
                <label className="text-xs text-slate-500 uppercase tracking-wider block mb-1">Date To</label>
                <input
                  type="date"
                  value={filters.dateTo || ''}
                  onChange={(e) => handleFilterChange('dateTo', e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/50"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
                <button
                  onClick={handleClearFilters}
                  className="text-sm text-slate-400 hover:text-white transition-colors"
                >
                  Clear all filters
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Error State */}
        {error && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">
            {error}
          </div>
        )}

        {/* Table */}
        <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
          {/* Table Header */}
          <div className="hidden lg:grid grid-cols-[180px_160px_120px_100px_1fr_80px] gap-4 px-6 py-3 border-b border-white/10 bg-white/5 text-xs text-slate-500 uppercase tracking-wider font-medium">
            <div>Timestamp</div>
            <div>Event</div>
            <div>Entity</div>
            <div>Action</div>
            <div>Actor</div>
            <div></div>
          </div>

          {/* Loading */}
          {loading && !data && (
            <div className="px-6 py-16 text-center text-slate-500">
              <RefreshCw size={24} className="animate-spin mx-auto mb-3 text-slate-600" />
              Loading audit logs...
            </div>
          )}

          {/* Empty State */}
          {!loading && data && data.logs.length === 0 && (
            <div className="px-6 py-16 text-center">
              <Shield size={32} className="mx-auto mb-3 text-slate-600" />
              <p className="text-slate-400">No audit logs found</p>
              {hasActiveFilters && (
                <button onClick={handleClearFilters} className="mt-2 text-sm text-rose-400 hover:text-rose-300">
                  Clear filters
                </button>
              )}
            </div>
          )}

          {/* Rows */}
          {data?.logs.map((log) => (
            <div
              key={log.id}
              className="grid grid-cols-1 lg:grid-cols-[180px_160px_120px_100px_1fr_80px] gap-2 lg:gap-4 px-6 py-4 border-b border-white/5 hover:bg-white/5 transition-colors cursor-pointer group"
              onClick={() => setSelectedLog(log)}
            >
              {/* Timestamp */}
              <div className="flex items-center gap-2">
                <Clock size={14} className="text-slate-600 hidden lg:block" />
                <div>
                  <p className="text-sm text-slate-300 font-mono">{formatRelativeTime(log.createdAt)}</p>
                  <p className="text-xs text-slate-600 hidden lg:block">{formatDateTime(log.createdAt)}</p>
                </div>
              </div>

              {/* Event Type */}
              <div className="flex items-center">
                <span className={`text-sm font-mono truncate ${getEventTypeColor(log.eventType)}`}>
                  {log.eventType}
                </span>
              </div>

              {/* Entity */}
              <div className="flex items-center">
                <span className="text-sm text-slate-300">
                  {log.entityType}
                  {log.entityId && (
                    <span className="text-slate-500 ml-1 text-xs">#{log.entityId.slice(0, 8)}</span>
                  )}
                </span>
              </div>

              {/* Action */}
              <div className="flex items-center">
                <span className={`px-2 py-0.5 rounded text-xs font-medium border ${getActionColor(log.action)}`}>
                  {log.action}
                </span>
              </div>

              {/* Actor */}
              <div className="flex items-center">
                <span className="text-sm text-slate-300">{log.actorName || 'System'}</span>
                {log.actorRole && (
                  <span className="ml-2 text-xs text-slate-500 capitalize">({log.actorRole})</span>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end">
                <button
                  className="p-1.5 rounded-lg text-slate-600 group-hover:text-slate-400 hover:bg-white/10 transition-colors"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedLog(log);
                  }}
                  aria-label="View details"
                >
                  <Eye size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Pagination */}
        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between mt-6">
            <p className="text-sm text-slate-500">
              Page {data.page} of {data.totalPages} &middot; {data.total.toLocaleString()} total
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handlePageChange(data.page - 1)}
                disabled={data.page <= 1}
                className="p-2 rounded-lg border border-white/10 bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft size={18} />
              </button>

              {/* Page numbers */}
              {Array.from({ length: Math.min(5, data.totalPages) }, (_, i) => {
                let pageNum: number;
                if (data.totalPages <= 5) {
                  pageNum = i + 1;
                } else if (data.page <= 3) {
                  pageNum = i + 1;
                } else if (data.page >= data.totalPages - 2) {
                  pageNum = data.totalPages - 4 + i;
                } else {
                  pageNum = data.page - 2 + i;
                }
                return (
                  <button
                    key={pageNum}
                    onClick={() => handlePageChange(pageNum)}
                    className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
                      pageNum === data.page
                        ? 'bg-rose-600 text-white'
                        : 'border border-white/10 bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                onClick={() => handlePageChange(data.page + 1)}
                disabled={data.page >= data.totalPages}
                className="p-2 rounded-lg border border-white/10 bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}

        {/* CSS for slow spin animation */}
        <style jsx>{`
          @keyframes spin-slow {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          .animate-spin-slow {
            animation: spin-slow 3s linear infinite;
          }
        `}</style>
      </div>

      {/* Detail Modal */}
      {selectedLog && <DetailModal log={selectedLog} onClose={() => setSelectedLog(null)} />}
    </main>
  );
}
