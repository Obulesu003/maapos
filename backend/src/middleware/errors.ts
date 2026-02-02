/**
 * Centralized Error Handler
 * Consistent error responses across all API endpoints
 */

export interface ApiError {
  code: string;
  message: string;
  details?: any;
  httpStatus: number;
}

// Error Codes
export const ErrorCodes = {
  // Auth Errors (401)
  UNAUTHORIZED: { code: 'AUTH_001', message: 'Unauthorized', httpStatus: 401 },
  INVALID_TOKEN: { code: 'AUTH_002', message: 'Invalid token', httpStatus: 401 },
  TOKEN_EXPIRED: { code: 'AUTH_003', message: 'Token expired', httpStatus: 401 },
  
  // Permission Errors (403)
  FORBIDDEN: { code: 'PERM_001', message: 'Forbidden', httpStatus: 403 },
  ROLE_REQUIRED: { code: 'PERM_002', message: 'Insufficient role', httpStatus: 403 },
  
  // Validation Errors (400)
  VALIDATION_FAILED: { code: 'VAL_001', message: 'Validation failed', httpStatus: 400 },
  MISSING_FIELD: { code: 'VAL_002', message: 'Required field missing', httpStatus: 400 },
  INVALID_FORMAT: { code: 'VAL_003', message: 'Invalid format', httpStatus: 400 },
  
  // Resource Errors (404/409)
  NOT_FOUND: { code: 'RES_001', message: 'Resource not found', httpStatus: 404 },
  ALREADY_EXISTS: { code: 'RES_002', message: 'Resource already exists', httpStatus: 409 },
  
  // Business Logic Errors (422)
  INSUFFICIENT_STOCK: { code: 'BIZ_001', message: 'Insufficient stock', httpStatus: 422 },
  ORDER_CLOSED: { code: 'BIZ_002', message: 'Order already closed', httpStatus: 422 },
  INVALID_DISCOUNT: { code: 'BIZ_003', message: 'Discount exceeds limit', httpStatus: 422 },
  
  // Server Errors (500)
  INTERNAL_ERROR: { code: 'SRV_001', message: 'Internal server error', httpStatus: 500 },
  DATABASE_ERROR: { code: 'SRV_002', message: 'Database error', httpStatus: 500 },
} as const;

/**
 * Create error response object
 */
export function createErrorResponse(
  error: typeof ErrorCodes[keyof typeof ErrorCodes],
  details?: any
) {
  return {
    status: error.httpStatus,
    jsonBody: {
      error: true,
      code: error.code,
      message: error.message,
      details,
      timestamp: new Date().toISOString(),
    },
  };
}

/**
 * Create success response object
 */
export function createSuccessResponse(data: any, status = 200) {
  return {
    status,
    headers: { 'Content-Type': 'application/json' },
    jsonBody: {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    },
  };
}

/**
 * Handle unknown errors safely
 */
export function handleUnknownError(error: unknown, context?: any) {
  console.error('[API Error]', error);
  
  if (context?.log) {
    context.log('[API Error]', error);
  }
  
  return createErrorResponse(ErrorCodes.INTERNAL_ERROR, {
    message: error instanceof Error ? error.message : 'Unknown error',
  });
}
