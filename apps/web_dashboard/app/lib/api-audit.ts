/**
 * API functions for querying and exporting audit logs.
 *
 * Provides:
 *   - getAuditLogs(filters) - paginated, filterable audit log queries
 *   - getAuditLogsByEntity(entityType, entityId) - history for a specific entity
 *   - exportAuditLogsToCSV(logs) - client-side CSV export
 */

import { supabase } from './supabaseClient';

// ==========================================
// Types
// ==========================================
export interface AuditLogEntry {
  id: string;
  eventType: string;
  entityType: string;
  entityId: string | null;
  actorId: string | null;
  actorName: string | null;
  actorRole: string | null;
  action: string;
  changes: Record<string, { old?: unknown; new?: unknown }>;
  metadata: Record<string, unknown>;
  outletId: string | null;
  createdAt: string;
}

export interface AuditLogFilters {
  page?: number;
  pageSize?: number;
  eventType?: string;
  entityType?: string;
  entityId?: string;
  actorId?: string;
  action?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

export interface AuditLogPage {
  logs: AuditLogEntry[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// ==========================================
// Map DB row to AuditLogEntry
// ==========================================
function mapRow(row: any): AuditLogEntry {
  return {
    id: row.id,
    eventType: row.event_type,
    entityType: row.entity_type,
    entityId: row.entity_id,
    actorId: row.actor_id,
    actorName: row.actor_name,
    actorRole: row.actor_role,
    action: row.action,
    changes: row.changes || {},
    metadata: row.metadata || {},
    outletId: row.outlet_id,
    createdAt: row.created_at,
  };
}

// ==========================================
// Query Audit Logs with Pagination & Filters
// ==========================================
export async function getAuditLogs(filters: AuditLogFilters = {}): Promise<AuditLogPage> {
  const page = filters.page || 1;
  const pageSize = filters.pageSize || 50;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  // Build query
  let query = supabase
    .from('audit_logs')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  // Apply filters
  if (filters.eventType) {
    query = query.eq('event_type', filters.eventType);
  }
  if (filters.entityType) {
    query = query.eq('entity_type', filters.entityType);
  }
  if (filters.entityId) {
    query = query.eq('entity_id', filters.entityId);
  }
  if (filters.actorId) {
    query = query.eq('actor_id', filters.actorId);
  }
  if (filters.action) {
    query = query.eq('action', filters.action);
  }
  if (filters.dateFrom) {
    query = query.gte('created_at', filters.dateFrom);
  }
  if (filters.dateTo) {
    query = query.lte('created_at', filters.dateTo);
  }
  if (filters.search) {
    // Search across event_type, entity_type, actor_name, and entity_id
    query = query.or(
      `event_type.ilike.%${filters.search}%,entity_type.ilike.%${filters.search}%,actor_name.ilike.%${filters.search}%,entity_id.ilike.%${filters.search}%`
    );
  }

  const { data, error, count } = await query;

  if (error) {
    console.error('[AuditAPI] Failed to fetch audit logs:', error);
    throw new Error(`Failed to fetch audit logs: ${error.message}`);
  }

  const total = count || 0;

  return {
    logs: (data || []).map(mapRow),
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

// ==========================================
// Get Audit Logs for a Specific Entity
// ==========================================
export async function getAuditLogsByEntity(
  entityType: string,
  entityId: string
): Promise<AuditLogEntry[]> {
  const { data, error } = await supabase
    .from('audit_logs')
    .select('*')
    .eq('entity_type', entityType)
    .eq('entity_id', entityId)
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) {
    console.error('[AuditAPI] Failed to fetch entity audit logs:', error);
    throw new Error(`Failed to fetch entity audit logs: ${error.message}`);
  }

  return (data || []).map(mapRow);
}

// ==========================================
// Export Audit Logs to CSV (Client-Side)
// ==========================================
export function exportAuditLogsToCSV(logs: AuditLogEntry[]): void {
  if (logs.length === 0) return;

  const headers = [
    'Timestamp',
    'Event Type',
    'Entity Type',
    'Entity ID',
    'Action',
    'Actor Name',
    'Actor Role',
    'Changes',
    'Metadata',
  ];

  const rows = logs.map((log) => [
    log.createdAt,
    log.eventType,
    log.entityType,
    log.entityId || '',
    log.action,
    log.actorName || '',
    log.actorRole || '',
    JSON.stringify(log.changes),
    JSON.stringify(log.metadata),
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map((row) =>
      row.map((cell) => {
        // Escape CSV cells containing commas, quotes, or newlines
        const str = String(cell);
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      }).join(',')
    ),
  ].join('\n');

  // Trigger download
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
