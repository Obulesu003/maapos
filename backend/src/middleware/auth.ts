/**
 * Auth Middleware - JWT Validation Pattern
 * For Azure Functions
 */

import { HttpRequest, InvocationContext } from '@azure/functions';
import { z } from 'zod';

// JWT Claims Schema
const JwtClaimsSchema = z.object({
  sub: z.string(), // Staff ID
  outletId: z.string().uuid(),
  role: z.enum(['waiter', 'captain', 'manager', 'admin']),
  name: z.string(),
  exp: z.number(),
});

export type JwtClaims = z.infer<typeof JwtClaimsSchema>;

export interface AuthenticatedRequest extends Omit<HttpRequest, 'user'> {
  user?: JwtClaims;
}

/**
 * Validate JWT from Authorization header
 * In production: Use Azure AD B2C or your JWT library
 */
export async function validateToken(request: HttpRequest): Promise<JwtClaims | null> {
  const authHeader = request.headers.get('Authorization');
  
  if (!authHeader?.startsWith('Bearer ')) {
    return null;
  }
  
  const token = authHeader.slice(7);
  
  try {
    // In production, decode and verify JWT signature here
    // For now, we'll decode without verification (DEMO ONLY)
    const [, payloadB64] = token.split('.');
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64').toString('utf-8'));
    
    // Validate claims
    const claims = JwtClaimsSchema.parse(payload);
    
    // Check expiration
    if (claims.exp < Date.now() / 1000) {
      return null;
    }
    
    return claims;
  } catch (error) {
    return null;
  }
}

/**
 * Middleware wrapper for protected routes
 */
export function withAuth(
  handler: (request: AuthenticatedRequest, context: InvocationContext) => Promise<any>,
  requiredRoles?: string[]
) {
  return async (request: HttpRequest, context: InvocationContext) => {
    const claims = await validateToken(request);
    
    if (!claims) {
      return {
        status: 401,
        jsonBody: { error: 'Unauthorized - Invalid or missing token' },
      };
    }
    
    // Role-based access control
    if (requiredRoles && !requiredRoles.includes(claims.role)) {
      return {
        status: 403,
        jsonBody: { error: `Forbidden - Requires role: ${requiredRoles.join(' or ')}` },
      };
    }
    
    // Attach user to request
    (request as any).user = claims;
    
    return handler(request as unknown as AuthenticatedRequest, context);
  };
}

/**
 * Helper to extract outlet from authenticated request
 */
export function getOutletId(request: AuthenticatedRequest): string {
  return request.user?.outletId || '';
}
