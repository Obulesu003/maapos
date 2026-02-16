/**
 * Payment Gateway Client
 *
 * All sensitive operations (order creation, signature verification, refunds)
 * are delegated to server-side API routes. This module handles:
 * - Loading the Razorpay checkout SDK
 * - Calling our Next.js API routes with auth tokens
 * - Types shared between client and server
 */

// ============================================
// Types
// ============================================

export interface PaymentIntent {
  id: string;               // Internal transaction ID
  razorpayOrderId: string;  // Razorpay order_xxxx ID
  amount: number;           // Amount in INR (not paisa)
  currency: string;
  status: 'created' | 'attempted' | 'paid';
}

export interface PaymentVerification {
  success: boolean;
  transactionId?: string;
  status?: string;
  message?: string;
}

export interface PaymentStatusResult {
  id: string;
  status: string;
  amount: number;
  method?: string;
  razorpayPaymentId?: string;
  razorpayOrderId?: string;
  createdAt: string;
}

export interface RefundResult {
  success: boolean;
  refundId?: string;
  status?: string;
  message?: string;
}

export interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: RazorpayResponse) => void;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
  modal?: {
    ondismiss?: () => void;
  };
}

export interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

// ============================================
// SDK Loader
// ============================================

let razorpayScriptLoaded = false;

/**
 * Loads the Razorpay checkout.js SDK into the page.
 * Cached: only loads once per page lifecycle.
 */
export const loadRazorpay = (): Promise<boolean> => {
  if (razorpayScriptLoaded && typeof window !== 'undefined' && window.Razorpay) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(false);
      return;
    }

    // Check if script already exists
    const existing = document.querySelector('script[src*="razorpay"]');
    if (existing) {
      razorpayScriptLoaded = true;
      resolve(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      razorpayScriptLoaded = true;
      resolve(true);
    };
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

// ============================================
// Auth Helper
// ============================================

/** Get the stored auth token for API calls. */
function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('maa_token');
}

/** Build authorization headers for API requests. */
function authHeaders(): Record<string, string> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// ============================================
// API Helpers
// ============================================

async function apiCall<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || `API call failed: ${res.status}`);
  }

  return data as T;
}

// ============================================
// Payment Operations (all delegate to server)
// ============================================

/**
 * Creates a Razorpay order via our server-side API route.
 * The server calls Razorpay Orders API and creates a payment_transactions record.
 */
export const createPaymentIntent = async (
  amount: number,
  orderId?: string,
  metadata?: Record<string, unknown>
): Promise<PaymentIntent> => {
  const result = await apiCall<{
    transactionId: string;
    razorpayOrderId: string;
    amount: number;
    currency: string;
    status: string;
  }>('/api/payments/create-order', {
    amount,
    orderId,
    metadata,
  });

  return {
    id: result.transactionId,
    razorpayOrderId: result.razorpayOrderId,
    amount: result.amount,
    currency: result.currency,
    status: result.status as PaymentIntent['status'],
  };
};

/**
 * Verifies payment signature via our server-side API route.
 * CRITICAL: Signature verification happens server-side only.
 */
export const verifyPayment = async (
  razorpayPaymentId: string,
  razorpayOrderId: string,
  razorpaySignature: string
): Promise<PaymentVerification> => {
  return apiCall<PaymentVerification>('/api/payments/verify', {
    razorpay_payment_id: razorpayPaymentId,
    razorpay_order_id: razorpayOrderId,
    razorpay_signature: razorpaySignature,
  });
};

/**
 * Initiates a refund via our server-side API route.
 * Requires manager role context (checked server-side).
 */
export const initiateRefund = async (
  transactionId: string,
  amount?: number,
  reason?: string
): Promise<RefundResult> => {
  return apiCall<RefundResult>('/api/payments/refund', {
    transactionId,
    amount,
    reason,
  });
};

/**
 * Gets payment status for a transaction.
 */
export const getPaymentStatus = async (transactionId: string): Promise<PaymentStatusResult> => {
  const res = await fetch(`/api/payments/status?id=${encodeURIComponent(transactionId)}`, {
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to get payment status');
  }
  return data as PaymentStatusResult;
};

/**
 * Records a cash/offline payment (no Razorpay involved).
 * Creates a payment_transactions record directly.
 */
export const recordOfflinePayment = async (params: {
  orderId: string;
  amount: number;
  method: 'cash' | 'upi';
  tipAmount?: number;
  metadata?: Record<string, unknown>;
}): Promise<{ transactionId: string; status: string }> => {
  return apiCall('/api/payments/record-offline', params);
};
