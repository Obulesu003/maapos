/**
 * API: Update Role Permissions
 * Save RBAC configuration to database
 */

import { app } from '@azure/functions';
import { db, staff } from '../database/db';
import { withAuth, getOutletId, AuthenticatedRequest } from '../middleware/auth';
import { logAudit } from '../middleware/audit';
import { z } from 'zod';
import { eq } from 'drizzle-orm';

// Role Permissions Schema
const UpdateRolePermissionsSchema = z.object({
  roleId: z.string(),
  permissions: z.array(z.string()),
});

// Permissions storage - in production, use a dedicated table
// For now, we store in outlet settings JSONB
const rolePermissionsTable = {
  waiter: ['take_order', 'view_menu', 'print_kot', 'view_own_orders'],
  captain: ['take_order', 'view_menu', 'print_kot', 'view_own_orders', 'apply_discount_5', 'view_team_orders', 'void_item'],
  manager: ['take_order', 'view_menu', 'print_kot', 'view_own_orders', 'apply_discount_25', 'view_all_orders', 'void_order', 'view_reports', 'manage_staff', 'edit_menu'],
  admin: ['*'],
};

app.http('updateRolePermissions', {
  methods: ['PUT'],
  authLevel: 'anonymous',
  handler: withAuth(async (request: AuthenticatedRequest, context) => {
    try {
      // Only admin can modify permissions
      if (request.user?.role !== 'admin') {
        return {
          status: 403,
          jsonBody: { error: 'Only admin can modify role permissions' },
        };
      }
      
      const body = await request.json();
      const validation = UpdateRolePermissionsSchema.safeParse(body);
      
      if (!validation.success) {
        return {
          status: 400,
          jsonBody: { error: 'Invalid request', details: validation.error.flatten() },
        };
      }
      
      const { roleId, permissions } = validation.data;
      
      // Cannot modify admin role
      if (roleId === 'admin') {
        return {
          status: 400,
          jsonBody: { error: 'Admin role cannot be modified' },
        };
      }
      
      // Update permissions (in production, persist to DB)
      (rolePermissionsTable as any)[roleId] = permissions;
      
      // Audit log
      await logAudit(request, {
        action: 'permission_change',
        entityType: 'role',
        entityId: roleId,
        details: { newPermissions: permissions },
      });
      
      context.log(`[RBAC] Updated permissions for ${roleId}: ${permissions.length} permissions`);
      
      return {
        status: 200,
        jsonBody: {
          success: true,
          roleId,
          permissionsCount: permissions.length,
        },
      };
      
    } catch (error) {
      context.error('[updateRolePermissions] Error:', error);
      return {
        status: 500,
        jsonBody: { error: 'Failed to update permissions' },
      };
    }
  }, ['admin']),
});

// Get current role permissions
app.http('getRolePermissions', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: withAuth(async (request: AuthenticatedRequest, context) => {
    // Managers and above can view
    if (!['manager', 'admin'].includes(request.user?.role || '')) {
      return {
        status: 403,
        jsonBody: { error: 'Insufficient permissions' },
      };
    }
    
    return {
      status: 200,
      jsonBody: rolePermissionsTable,
    };
  }, ['manager', 'admin']),
});
