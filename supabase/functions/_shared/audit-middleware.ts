/**
 * Audit logging middleware.
 * Import this in any Edge Function to log audit events.
 *
 * Usage:
 *   import { logAudit } from "../_shared/audit-middleware.ts";
 *   await logAudit(user, "order", orderId, "create", { total: 500 });
 */

import { getAdminClient, type AuthUser } from "./auth.ts";

export async function logAudit(
  user: AuthUser,
  entityType: string,
  entityId: string | null,
  action: string,
  changes?: Record<string, unknown> | null,
  metadata?: Record<string, unknown> | null,
): Promise<void> {
  try {
    const admin = getAdminClient();
    await admin.from("audit_logs_v2").insert({
      outlet_id: user.outletId,
      entity_type: entityType,
      entity_id: entityId,
      action,
      actor_id: user.userId,
      actor_name: user.name || null,
      actor_role: user.role,
      changes: changes || null,
      metadata: metadata || null,
    });
  } catch (err) {
    // Never let audit logging break the main operation
    console.error("Audit log failed:", err);
  }
}
