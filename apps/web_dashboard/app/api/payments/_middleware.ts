/**
 * Authentication middleware for payment API routes.
 *
 * Verifies the Supabase JWT, extracts user/outlet/role,
 * and enforces required roles before allowing access.
 */

import { NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { errorResponse } from './_helpers';

export interface AuthenticatedUser {
  userId: string;
  outletId: string;
  role: string;
  staffId?: string;
}

export interface AuthenticatedRequest {
  user: AuthenticatedUser;
  request: NextRequest;
}

type RouteHandler = (
  request: NextRequest,
  user: AuthenticatedUser
) => Promise<Response>;

/**
 * Wraps an API route handler with JWT authentication.
 * Extracts user from Supabase auth, verifies outlet membership,
 * and optionally enforces minimum role.
 *
 * @param handler - The route handler to wrap
 * @param options - Optional: requiredRoles (user must have one of these roles)
 */
export function withApiAuth(
  handler: RouteHandler,
  options?: { requiredRoles?: string[] }
) {
  return async (request: NextRequest): Promise<Response> => {
    try {
      const authHeader = request.headers.get('authorization');
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return errorResponse('Authentication required', 401);
      }

      const token = authHeader.slice(7);
      if (!token) {
        return errorResponse('Authentication required', 401);
      }

      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

      if (!supabaseUrl || !supabaseAnonKey) {
        console.error('[Auth] Supabase configuration missing');
        return errorResponse('Server configuration error', 500);
      }

      // Create a client with the user's JWT to verify it
      const supabase = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
      });

      const { data: { user }, error: authError } = await supabase.auth.getUser();

      if (authError || !user) {
        return errorResponse('Invalid or expired token', 401);
      }

      // Extract outlet and role from user metadata or app_metadata
      const appMeta = user.app_metadata || {};
      const userMeta = user.user_metadata || {};

      const outletId = appMeta.outlet_id || userMeta.outlet_id || '';
      const role = appMeta.role || userMeta.role || 'waiter';
      const staffId = appMeta.staff_id || userMeta.staff_id || undefined;

      if (!outletId) {
        return errorResponse('User is not associated with an outlet', 403);
      }

      // Check required roles
      if (options?.requiredRoles && options.requiredRoles.length > 0) {
        const ROLE_HIERARCHY: Record<string, number> = {
          owner: 4,
          admin: 3,
          manager: 2,
          captain: 1,
          waiter: 0,
        };

        const userLevel = ROLE_HIERARCHY[role] ?? 0;
        const minRequiredLevel = Math.min(
          ...options.requiredRoles.map((r) => ROLE_HIERARCHY[r] ?? 0)
        );

        if (userLevel < minRequiredLevel) {
          return errorResponse(
            `Insufficient permissions. Required role: ${options.requiredRoles.join(' or ')}`,
            403
          );
        }
      }

      const authenticatedUser: AuthenticatedUser = {
        userId: user.id,
        outletId,
        role,
        staffId,
      };

      return handler(request, authenticatedUser);
    } catch (err: any) {
      console.error('[Auth] Middleware error:', err);
      return errorResponse('Authentication failed', 401);
    }
  };
}
