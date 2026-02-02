/**
 * Audit Logger - Track Sensitive Actions
 * Logs to audit_logs table for compliance and debugging
 */

import { db, auditLogs } from '../database/db';
import { AuthenticatedRequest } from './auth';

export type AuditAction = 
  | 'login'
  | 'logout'
  | 'order_create'
  | 'order_void'
  | 'item_void'
  | 'discount_apply'
  | 'discount_override'
  | 'payment_complete'
  | 'payment_refund'
  | 'stock_adjust'
  | 'price_change'
  | 'role_change'
  | 'permission_change';

interface AuditLogEntry {
  action: AuditAction;
  entityType?: string;
  entityId?: string;
  details?: Record<string, any>;
}

/**
 * Log an auditable action.
 */
export async function logAudit(
  request: AuthenticatedRequest,
  entry: AuditLogEntry
): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      outletId: request.user?.outletId,
      staffId: request.user?.sub,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      details: entry.details,
    });
  } catch (error) {
    // Don't fail the main operation if audit logging fails
    console.error('[AUDIT] Failed to log:', error);
  }
}

/**
 * Query audit logs for a specific entity or time range.
 */
export async function getAuditLogs(params: {
  outletId: string;
  entityType?: string;
  entityId?: string;
  action?: AuditAction;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
}) {
  // TODO: Implement query with filters
  return [];
}
