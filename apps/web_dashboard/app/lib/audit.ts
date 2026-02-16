/**
 * Audit Logging Utility for MAA POS
 *
 * Provides non-blocking, fire-and-forget audit logging for all mutations.
 * Logs are written to the audit_logs table in Supabase and are immutable
 * (no UPDATE or DELETE allowed at the database level).
 *
 * Usage:
 *   import { logOrderEvent, logPaymentEvent, logStaffEvent, logSettingsEvent, logAuditEvent } from './audit';
 *   logOrderEvent('ORDER_CREATED', orderId, { items, total }, actorOverride);
 */

import { supabase } from './supabaseClient';

// ==========================================
// Event Type Constants
// ==========================================
export const AuditEventType = {
  // Orders
  ORDER_CREATED: 'ORDER_CREATED',
  ORDER_UPDATED: 'ORDER_UPDATED',
  ORDER_CANCELLED: 'ORDER_CANCELLED',
  ORDER_VOIDED: 'ORDER_VOIDED',
  ORDER_RECALLED: 'ORDER_RECALLED',

  // Payments
  PAYMENT_PROCESSED: 'PAYMENT_PROCESSED',
  PAYMENT_REFUNDED: 'PAYMENT_REFUNDED',

  // Products
  PRODUCT_CREATED: 'PRODUCT_CREATED',
  PRODUCT_UPDATED: 'PRODUCT_UPDATED',
  PRODUCT_DELETED: 'PRODUCT_DELETED',
  PRODUCT_BULK_UPDATED: 'PRODUCT_BULK_UPDATED',

  // Customers
  CUSTOMER_CREATED: 'CUSTOMER_CREATED',
  CUSTOMER_UPDATED: 'CUSTOMER_UPDATED',

  // Staff
  STAFF_LOGIN: 'STAFF_LOGIN',
  STAFF_LOGOUT: 'STAFF_LOGOUT',
  STAFF_CREATED: 'STAFF_CREATED',
  STAFF_UPDATED: 'STAFF_UPDATED',

  // Settings
  SETTINGS_CHANGED: 'SETTINGS_CHANGED',

  // Shifts
  SHIFT_OPENED: 'SHIFT_OPENED',
  SHIFT_CLOSED: 'SHIFT_CLOSED',

  // Inventory
  STOCK_RESTOCKED: 'STOCK_RESTOCKED',
  STOCK_ADJUSTED: 'STOCK_ADJUSTED',
  WASTAGE_LOGGED: 'WASTAGE_LOGGED',
} as const;

export type AuditEventTypeValue = (typeof AuditEventType)[keyof typeof AuditEventType];

// ==========================================
// Types
// ==========================================
export interface AuditActor {
  id: string;
  name: string;
  role: string;
}

export interface AuditEvent {
  eventType: AuditEventTypeValue | string;
  entityType: string;
  entityId?: string;
  action: string;
  changes?: Record<string, { old?: unknown; new?: unknown }>;
  metadata?: Record<string, unknown>;
  actor?: AuditActor;
  outletId?: string;
}

// ==========================================
// Get Current Actor from LocalStorage
// ==========================================
export function getCurrentActor(): AuditActor | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('maa_user');
    if (!raw) return null;
    const user = JSON.parse(raw);
    return {
      id: user.id || 'unknown',
      name: user.name || 'Unknown',
      role: user.role || 'unknown',
    };
  } catch {
    return null;
  }
}

// ==========================================
// Get Browser Metadata
// ==========================================
function getBrowserMetadata(): Record<string, unknown> {
  if (typeof window === 'undefined') return {};
  return {
    userAgent: navigator.userAgent,
    url: window.location.pathname,
    timestamp: new Date().toISOString(),
  };
}

// ==========================================
// Diff Utility
// ==========================================
/**
 * Computes a shallow diff between two objects.
 * Returns { field: { old, new } } for each changed field.
 */
export function computeChanges(
  oldObj: Record<string, unknown> | null | undefined,
  newObj: Record<string, unknown> | null | undefined
): Record<string, { old: unknown; new: unknown }> {
  if (!oldObj && !newObj) return {};
  if (!oldObj) {
    // Everything is new
    const changes: Record<string, { old: unknown; new: unknown }> = {};
    for (const key of Object.keys(newObj!)) {
      changes[key] = { old: null, new: newObj![key] };
    }
    return changes;
  }
  if (!newObj) return {};

  const changes: Record<string, { old: unknown; new: unknown }> = {};
  const allKeys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);

  for (const key of allKeys) {
    const oldVal = oldObj[key];
    const newVal = newObj[key];
    // Skip functions and identical values
    if (typeof oldVal === 'function' || typeof newVal === 'function') continue;
    if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
      changes[key] = { old: oldVal ?? null, new: newVal ?? null };
    }
  }

  return changes;
}

// ==========================================
// Core Logging Function
// ==========================================
/**
 * Writes an audit event to the audit_logs table.
 * This is fire-and-forget: errors are caught and logged to console,
 * never thrown to callers. Audit logging must never break main flows.
 */
export function logAuditEvent(event: AuditEvent): void {
  const actor = event.actor || getCurrentActor();
  const browserMeta = getBrowserMetadata();

  const row = {
    event_type: event.eventType,
    entity_type: event.entityType,
    entity_id: event.entityId || null,
    actor_id: actor?.id || null,
    actor_name: actor?.name || null,
    actor_role: actor?.role || null,
    action: event.action,
    changes: event.changes || {},
    metadata: { ...browserMeta, ...(event.metadata || {}) },
    outlet_id: event.outletId || getOutletId() || null,
  };

  // Fire-and-forget: don't await, don't throw
  supabase
    .from('audit_logs')
    .insert(row)
    .then(({ error }) => {
      if (error) {
        console.warn('[Audit] Failed to write audit log:', error.message);
      }
    })
    .catch((err) => {
      console.warn('[Audit] Unexpected error writing audit log:', err);
    });
}

/**
 * Batch insert multiple audit events at once.
 * Useful for bulk operations (e.g., bulk product status update).
 */
export function logAuditEventBatch(events: AuditEvent[]): void {
  if (events.length === 0) return;

  const actor = getCurrentActor();
  const browserMeta = getBrowserMetadata();
  const outletId = getOutletId();

  const rows = events.map((event) => {
    const eventActor = event.actor || actor;
    return {
      event_type: event.eventType,
      entity_type: event.entityType,
      entity_id: event.entityId || null,
      actor_id: eventActor?.id || null,
      actor_name: eventActor?.name || null,
      actor_role: eventActor?.role || null,
      action: event.action,
      changes: event.changes || {},
      metadata: { ...browserMeta, ...(event.metadata || {}) },
      outlet_id: event.outletId || outletId || null,
    };
  });

  supabase
    .from('audit_logs')
    .insert(rows)
    .then(({ error }) => {
      if (error) {
        console.warn('[Audit] Failed to write batch audit logs:', error.message);
      }
    })
    .catch((err) => {
      console.warn('[Audit] Unexpected error writing batch audit logs:', err);
    });
}

// ==========================================
// Helper: Get Outlet ID
// ==========================================
function getOutletId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('maa_user');
    if (!raw) return null;
    const user = JSON.parse(raw);
    return user.outletId || null;
  } catch {
    return null;
  }
}

// ==========================================
// Domain-Specific Helpers
// ==========================================

/**
 * Log an order-related event.
 */
export function logOrderEvent(
  eventType: string,
  orderId: string,
  details?: Record<string, unknown>,
  actor?: AuditActor
): void {
  logAuditEvent({
    eventType,
    entityType: 'order',
    entityId: orderId,
    action: eventType.toLowerCase().replace('order_', ''),
    metadata: details,
    actor,
  });
}

/**
 * Log a payment-related event.
 */
export function logPaymentEvent(
  eventType: string,
  paymentId: string,
  details?: Record<string, unknown>,
  actor?: AuditActor
): void {
  logAuditEvent({
    eventType,
    entityType: 'payment',
    entityId: paymentId,
    action: eventType.toLowerCase().replace('payment_', ''),
    metadata: details,
    actor,
  });
}

/**
 * Log a staff-related event.
 */
export function logStaffEvent(
  eventType: string,
  staffId: string,
  details?: Record<string, unknown>,
  actor?: AuditActor
): void {
  logAuditEvent({
    eventType,
    entityType: 'staff',
    entityId: staffId,
    action: eventType.toLowerCase().replace('staff_', ''),
    metadata: details,
    actor,
  });
}

/**
 * Log a settings-related event.
 */
export function logSettingsEvent(
  settingsKey: string,
  changes?: Record<string, { old?: unknown; new?: unknown }>,
  actor?: AuditActor
): void {
  logAuditEvent({
    eventType: AuditEventType.SETTINGS_CHANGED,
    entityType: 'settings',
    entityId: settingsKey,
    action: 'update',
    changes,
    actor,
  });
}

/**
 * Log a product-related event.
 */
export function logProductEvent(
  eventType: string,
  productId: string,
  details?: Record<string, unknown>,
  changes?: Record<string, { old?: unknown; new?: unknown }>,
  actor?: AuditActor
): void {
  logAuditEvent({
    eventType,
    entityType: 'product',
    entityId: productId,
    action: eventType.toLowerCase().replace('product_', ''),
    changes,
    metadata: details,
    actor,
  });
}

/**
 * Log a customer-related event.
 */
export function logCustomerEvent(
  eventType: string,
  customerId: string,
  details?: Record<string, unknown>,
  actor?: AuditActor
): void {
  logAuditEvent({
    eventType,
    entityType: 'customer',
    entityId: customerId,
    action: eventType.toLowerCase().replace('customer_', ''),
    metadata: details,
    actor,
  });
}
