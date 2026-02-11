import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './expressAuth';

/**
 * Middleware to ensure outletId exists in authenticated request.
 * Issue #12: Centralized outletId validation to prevent undefined writes to database
 *
 * Returns 400 error if outletId is missing from the authenticated user.
 * Must be used after authenticate() middleware.
 *
 * Usage:
 * ```typescript
 * router.get('/endpoint',
 *   authenticate(['admin', 'captain']),
 *   requireOutletId,
 *   async (req, res) => {
 *     const outletId = req.user!.outletId; // Safe to use non-null assertion
 *     // ... route logic
 *   }
 * );
 * ```
 */
export function requireOutletId(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
): void {
    if (!req.user?.outletId) {
        res.status(400).json({
            error: 'outletId required',
            message: 'Request must include valid outletId from authenticated user',
        });
        return;
    }
    next();
}
