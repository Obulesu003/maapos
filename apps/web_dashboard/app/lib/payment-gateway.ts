export interface PaymentIntent {
  id: string;
  amount: number;
  currency: string;
  status: 'created' | 'attempted' | 'paid';
}

export interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: any) => void;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
}

// Mock Razorpay load for development without script tag
export const loadRazorpay = (): Promise<boolean> => {
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export const createPaymentIntent = async (amount: number): Promise<PaymentIntent> => {
  // In real app, call backend to create order on Razorpay
  // const res = await fetch('/api/create-payment', { method: 'POST', body: JSON.stringify({ amount }) });
  // return res.json();
  
  // Mock response
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        id: `order_${Date.now()}`,
        amount,
        currency: 'INR',
        status: 'created'
      });
    }, 500);
  });
};

export const verifyPayment = async (paymentResponse: any): Promise<boolean> => {
  // Verify signature on backend
  // const res = await fetch('/api/verify-payment', { method: 'POST', body: JSON.stringify(paymentResponse) });
  // return res.json().success;

  return true;
};
