import { app } from '@azure/functions';
import { db, staff } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { eq, and } from 'drizzle-orm';
import * as bcrypt from 'bcrypt';

app.http('verifyPin', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: withAuth(async (request: AuthenticatedRequest, context) => {
    // Check if current user is already manager? 
    // Usually 'verifyPin' is used when a Waiter needs a Manager to type their PIN.
    
    try {
      const body = await request.json() as { pin: string };
      const { pin } = body;
      const outletId = getOutletId(request);

      if (!pin) return { status: 400, jsonBody: { error: 'PIN required' } };

      // Find ANY manager/admin in the outlet that matches this PIN
      // Note: In a real high-security app, we'd ask for Manager ID + PIN.
      // For simplicity/speed here, we check if *any* active manager has this PIN.
      // This is slightly inefficient (checking all managers) but acceptable for small outlet staff count.
      
      const managers = await db
        .select()
        .from(staff)
        .where(
          and(
            eq(staff.outletId, outletId),
            eq(staff.isActive, true)
          )
        );
        
      // Filter for managers/admins
      const authorizedStaff = managers.filter(s => s.role === 'manager' || s.role === 'admin');
      
      let isValid = false;
      for (const m of authorizedStaff) {
        if (await bcrypt.compare(pin, m.pin)) {
          isValid = true;
          break;
        }
      }

      if (isValid) {
        return { status: 200, jsonBody: { success: true } };
      } else {
        return { status: 403, jsonBody: { error: 'Invalid Manager PIN' } };
      }

    } catch (error) {
      context.error('[verifyPin] Error:', error);
      return {
        status: 500,
        jsonBody: { error: 'Verification failed' },
      };
    }
  }, ['waiter', 'captain', 'manager', 'admin']),
});
