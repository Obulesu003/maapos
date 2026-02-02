/**
 * Webhook Signature Verification
 * SECURITY: Verify HMAC signatures from payment gateways and aggregators
 */

import * as crypto from 'crypto';

interface WebhookConfig {
  secret: string;
  headerName: string;
  algorithm?: string;
}

const webhookConfigs: Record<string, WebhookConfig> = {
  razorpay: {
    secret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
    headerName: 'X-Razorpay-Signature',
    algorithm: 'sha256',
  },
  zomato: {
    secret: process.env.ZOMATO_WEBHOOK_SECRET || '',
    headerName: 'X-Zomato-Signature',
    algorithm: 'sha256',
  },
  swiggy: {
    secret: process.env.SWIGGY_WEBHOOK_SECRET || '',
    headerName: 'X-Swiggy-Signature',
    algorithm: 'sha256',
  },
};

/**
 * Verify webhook signature using HMAC
 */
export function verifyWebhookSignature(
  provider: keyof typeof webhookConfigs,
  payload: string,
  signature: string
): boolean {
  const config = webhookConfigs[provider];
  
  if (!config || !config.secret) {
    console.warn(`[WEBHOOK] No secret configured for ${provider}`);
    return false;
  }
  
  const expectedSignature = crypto
    .createHmac(config.algorithm || 'sha256', config.secret)
    .update(payload)
    .digest('hex');
  
  // Constant-time comparison to prevent timing attacks
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}

/**
 * Extract signature from request headers
 */
export function getSignatureFromRequest(
  provider: keyof typeof webhookConfigs,
  headers: Headers
): string | null {
  const config = webhookConfigs[provider];
  if (!config) return null;
  
  return headers.get(config.headerName);
}

/**
 * Middleware wrapper for webhook endpoints
 */
export function withWebhookVerification(
  provider: keyof typeof webhookConfigs,
  handler: (req: any, ctx: any) => Promise<any>
) {
  return async (request: any, context: any) => {
    const signature = getSignatureFromRequest(provider, request.headers);
    
    if (!signature) {
      context.warn(`[WEBHOOK] Missing signature header for ${provider}`);
      return {
        status: 401,
        jsonBody: { error: 'Missing webhook signature' },
      };
    }
    
    const rawBody = await request.text();
    
    if (!verifyWebhookSignature(provider, rawBody, signature)) {
      context.warn(`[WEBHOOK] Invalid signature for ${provider}`);
      return {
        status: 401,
        jsonBody: { error: 'Invalid webhook signature' },
      };
    }
    
    // Parse body and attach to request
    try {
      request.parsedBody = JSON.parse(rawBody);
    } catch {
      return {
        status: 400,
        jsonBody: { error: 'Invalid JSON body' },
      };
    }
    
    return handler(request, context);
  };
}
