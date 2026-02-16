/**
 * In-memory sliding window rate limiter per IP.
 *
 * Each endpoint can specify its own limit and window.
 * Not suitable for multi-instance deployments — use Redis for that.
 */

import { NextRequest } from 'next/server';
import { errorResponse } from './_helpers';

interface RateLimitEntry {
  timestamps: number[];
}

const store = new Map<string, RateLimitEntry>();

// Cleanup stale entries every 5 minutes
const CLEANUP_INTERVAL = 5 * 60 * 1000;
let lastCleanup = Date.now();

function cleanup(windowMs: number) {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL) return;
  lastCleanup = now;

  const cutoff = now - windowMs * 2; // Keep entries within 2x window
  for (const [key, entry] of store) {
    entry.timestamps = entry.timestamps.filter((t) => t > cutoff);
    if (entry.timestamps.length === 0) {
      store.delete(key);
    }
  }
}

function getClientIp(request: NextRequest): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

export interface RateLimitConfig {
  /** Max requests allowed in the window */
  limit: number;
  /** Window size in seconds */
  windowSeconds: number;
}

/**
 * Check rate limit for a request. Returns null if allowed,
 * or a 429 Response if rate-limited.
 */
export function checkRateLimit(
  request: NextRequest,
  endpoint: string,
  config: RateLimitConfig
): Response | null {
  const ip = getClientIp(request);
  const key = `${endpoint}:${ip}`;
  const now = Date.now();
  const windowMs = config.windowSeconds * 1000;

  cleanup(windowMs);

  const entry = store.get(key) || { timestamps: [] };

  // Remove timestamps outside the current window
  entry.timestamps = entry.timestamps.filter((t) => t > now - windowMs);

  if (entry.timestamps.length >= config.limit) {
    const retryAfter = Math.ceil(
      (entry.timestamps[0] + windowMs - now) / 1000
    );
    return new Response(
      JSON.stringify({
        error: 'Too many requests. Please try again later.',
      }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': String(retryAfter),
          'X-RateLimit-Limit': String(config.limit),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(
            Math.ceil((entry.timestamps[0] + windowMs) / 1000)
          ),
        },
      }
    );
  }

  entry.timestamps.push(now);
  store.set(key, entry);

  return null;
}

/** Pre-configured rate limits for payment endpoints */
export const RATE_LIMITS: Record<string, RateLimitConfig> = {
  'create-order': { limit: 10, windowSeconds: 60 },
  refund: { limit: 5, windowSeconds: 60 },
  'record-offline': { limit: 20, windowSeconds: 60 },
  verify: { limit: 20, windowSeconds: 60 },
  status: { limit: 60, windowSeconds: 60 },
  webhook: { limit: 100, windowSeconds: 60 },
};
