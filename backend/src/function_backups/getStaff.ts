/**
 * API: Get Staff List
 * SECURITY: Manager/Admin only
 */

import { app } from '@azure/functions';
import { db, staff } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { eq } from 'drizzle-orm';

const getStaffHandler = withAuth(async (request: AuthenticatedRequest, context) => {
    const outletId = getOutletId(request);

    // Ensure only managers/admins can view staff list
    if (!['manager', 'admin'].includes(request.user?.role || '')) {
        return { status: 403, jsonBody: { error: "Unauthorized" } };
    }

    try {
        const staffList = await db
            .select({
                id: staff.id,
                name: staff.name,
                role: staff.role,
                phone: staff.phone,
                isActive: staff.isActive,
            })
            .from(staff)
            .where(outletId ? eq(staff.outletId, outletId) : undefined);

        return {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
            jsonBody: staffList,
        };
    } catch (error) {
        context.error('[getStaff] Error:', error);
        return {
            status: 500,
            jsonBody: { error: 'Failed to fetch staff' },
        };
    }
}, ['manager', 'admin']);

app.http('getStaff', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: getStaffHandler,
});
