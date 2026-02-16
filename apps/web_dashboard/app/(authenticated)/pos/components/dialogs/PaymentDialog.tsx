'use client';

import { useState, useEffect } from 'react';
import RazorpayCheckout from './RazorpayCheckout';
import QRCode from 'react-qr-code';
import { supabase } from '../../../../lib/supabaseClient';
import { recordOfflinePayment } from '../../../../lib/payment-gateway';
import { usePaymentSettings } from '../../../../lib/usePaymentSettings';

type PaymentMethod = 'cash' | 'card' | 'upi' | 'split' | 'borrow';
type PaymentStatus = 'idle' | 'processing' | 'success' | 'failed';

interface CreditInfo {
  credit_limit: number;
  outstanding_balance: number;
  available_credit: number;
}

interface PaymentDialogProps {
  total: number;
  orderId?: string;
  selectedCustomer?: { id: string; name: string; phone: string } | null;
  onConfirm: (method: PaymentMethod, cashReceived?: number, paymentId?: string, transactionId?: string) => void;
  onClose: () => void;
}

export default function PaymentDialog({ total, orderId, selectedCustomer, onConfirm, onClose }: PaymentDialogProps) {
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod | null>(null);
  const [cashReceived, setCashReceived] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showRazorpay, setShowRazorpay] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('idle');
  const [statusMessage, setStatusMessage] = useState('');

  // Tip state
  const [tipAmount, setTipAmount] = useState('');
  const [showTipInput, setShowTipInput] = useState(false);

  // Borrow/Credit state
  const [creditInfo, setCreditInfo] = useState<CreditInfo | null>(null);
  const [creditLoading, setCreditLoading] = useState(false);
  const [creditError, setCreditError] = useState<string | null>(null);

  // Dynamic payment settings
  const { settings: paySettings, loading: paySettingsLoading } = usePaymentSettings();

  const allPaymentMethods = [
    { id: 'cash' as PaymentMethod, label: 'Cash', icon: '💵', color: 'emerald' },
    { id: 'card' as PaymentMethod, label: 'Card', icon: '💳', color: 'blue' },
    { id: 'upi' as PaymentMethod, label: 'UPI (Verified)', icon: '📱', color: 'purple' },
    { id: 'split' as PaymentMethod, label: 'Split', icon: '✂️', color: 'amber' },
    { id: 'borrow' as PaymentMethod, label: 'Borrow/Udhar', icon: '📒', color: 'rose' },
  ];

  // Filter methods based on settings
  const paymentMethods = allPaymentMethods.filter(m => {
    if (m.id === 'card') return paySettings.razorpay_enabled;
    if (m.id === 'upi') return paySettings.upi_enabled;
    return true;
  });

  const quickCashAmounts = [
    Math.ceil(total / 10) * 10,
    Math.ceil(total / 50) * 50,
    Math.ceil(total / 100) * 100,
    Math.ceil(total / 500) * 500,
  ].filter((v, i, a) => a.indexOf(v) === i && v >= total).slice(0, 4);

  const quickTipAmounts = [0, 10, 20, 50, 100];

  const change = cashReceived ? parseFloat(cashReceived) - total : 0;
  const tipValue = parseFloat(tipAmount) || 0;

  // Fetch credit info when borrow is selected and customer exists
  useEffect(() => {
    if (selectedMethod !== 'borrow' || !selectedCustomer?.id) {
      setCreditInfo(null);
      setCreditError(null);
      return;
    }

    async function fetchCreditInfo() {
      setCreditLoading(true);
      setCreditError(null);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (!token) throw new Error('Not authenticated');

        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
        const res = await fetch(
          `${supabaseUrl}/functions/v1/khata?action=customer-credit&customer_id=${selectedCustomer!.id}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!res.ok) throw new Error('Failed to fetch credit info');
        const data = await res.json();
        setCreditInfo({
          credit_limit: data.credit_limit ?? 5000,
          outstanding_balance: data.outstanding_balance ?? 0,
          available_credit: (data.credit_limit ?? 5000) - (data.outstanding_balance ?? 0),
        });
      } catch (err: any) {
        setCreditError(err.message || 'Failed to fetch credit info');
      } finally {
        setCreditLoading(false);
      }
    }

    fetchCreditInfo();
  }, [selectedMethod, selectedCustomer?.id]);

  const borrowExceedsLimit = creditInfo ? total > creditInfo.available_credit : false;
  const borrowExcessAmount = creditInfo ? total - creditInfo.available_credit : 0;

  async function handleConfirm() {
    if (!selectedMethod) return;

    // Cash validation
    if (selectedMethod === 'cash' && (!cashReceived || parseFloat(cashReceived) < total)) {
      alert('Insufficient cash received');
      return;
    }

    // Borrow validation
    if (selectedMethod === 'borrow') {
      if (!selectedCustomer) {
        alert('Please select a customer first to use credit');
        return;
      }
      if (borrowExceedsLimit) {
        alert(`Exceeds credit limit by ₹${borrowExcessAmount.toFixed(2)}`);
        return;
      }
    }

    // Razorpay Flow (Card Only)
    if (selectedMethod === 'card') {
      setShowRazorpay(true);
      return;
    }

    // Record offline payments (cash, UPI) in payment_transactions
    setIsProcessing(true);
    setPaymentStatus('processing');

    try {
      if ((selectedMethod === 'cash' || selectedMethod === 'upi') && orderId) {
        const result = await recordOfflinePayment({
          orderId,
          amount: total,
          method: selectedMethod,
          tipAmount: tipValue,
          metadata: {
            cashReceived: selectedMethod === 'cash' ? parseFloat(cashReceived) : undefined,
            changeGiven: selectedMethod === 'cash' ? change : undefined,
            customerName: selectedCustomer?.name,
            customerId: selectedCustomer?.id,
          },
        });

        setPaymentStatus('success');
        setStatusMessage('Payment recorded');

        setTimeout(() => {
          onConfirm(
            selectedMethod,
            selectedMethod === 'cash' ? parseFloat(cashReceived) : undefined,
            undefined,
            result.transactionId
          );
        }, 400);
        return;
      }

      // Fallback: confirm without transaction recording (borrow, or no orderId)
      setPaymentStatus('success');
      console.log('[PaymentDialog] Confirming payment:', selectedMethod);
      setTimeout(() => {
        onConfirm(selectedMethod, selectedMethod === 'cash' ? parseFloat(cashReceived) : undefined);
      }, 300);
    } catch (err: any) {
      console.error('[PaymentDialog] Error recording payment:', err);
      setPaymentStatus('failed');
      setStatusMessage(err.message || 'Failed to record payment');

      // Fall back to confirming without transaction tracking after brief delay
      setTimeout(() => {
        onConfirm(selectedMethod, selectedMethod === 'cash' ? parseFloat(cashReceived) : undefined);
      }, 1500);
    }
  }

  function handlePaymentSuccess(paymentId: string, transactionId?: string) {
    setPaymentStatus('success');
    setStatusMessage('Payment verified');
    if (selectedMethod) {
      setTimeout(() => {
        onConfirm(selectedMethod, undefined, paymentId, transactionId);
      }, 400);
    }
  }

  function handlePaymentFailure(error: any) {
    setShowRazorpay(false);
    setPaymentStatus('failed');
    setStatusMessage(error.description || 'Payment failed');
    setTimeout(() => {
      setPaymentStatus('idle');
      setStatusMessage('');
    }, 3000);
  }

  if (showRazorpay) {
    return (
      <RazorpayCheckout
        amount={total + tipValue}
        orderId={orderId}
        customerName={selectedCustomer?.name}
        customerPhone={selectedCustomer?.phone}
        keyId={paySettings.razorpay_key_id || undefined}
        onSuccess={handlePaymentSuccess}
        onFailure={handlePaymentFailure}
        onClose={() => setShowRazorpay(false)}
      />
    );
  }

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-white/10 shadow-2xl max-h-[90vh] overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
        {/* Header */}
        <div className="p-4 border-b border-white/10 sticky top-0 bg-slate-900/95 backdrop-blur z-10">
          <h2 className="text-lg font-bold text-white">Payment</h2>
          <p className="text-2xl font-bold text-indigo-400 mt-1">
            ₹{total.toFixed(2)}
            {tipValue > 0 && (
              <span className="text-sm text-emerald-400 ml-2">+ ₹{tipValue.toFixed(2)} tip</span>
            )}
          </p>
        </div>

        {/* Payment Status Banner */}
        {paymentStatus === 'success' && (
          <div className="mx-4 mt-3 p-3 rounded-lg text-center text-sm font-medium bg-emerald-500/20 border border-emerald-500/30 text-emerald-400">
            {statusMessage || 'Payment Successful'}
          </div>
        )}
        {paymentStatus === 'failed' && (
          <div className="mx-4 mt-3 p-3 rounded-lg text-center text-sm font-medium bg-red-500/20 border border-red-500/30 text-red-400">
            {statusMessage || 'Payment Failed'}
          </div>
        )}

        <div className="p-4 space-y-4">
          {/* Payment Method Selection */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">Select Payment Method</label>
            <div className="grid grid-cols-3 gap-3">
              {paymentMethods.map(method => (
                <button
                  key={method.id}
                  onClick={() => {
                    setSelectedMethod(method.id);
                    setPaymentStatus('idle');
                    setStatusMessage('');
                    if (method.id === 'cash') {
                      setCashReceived(total.toString());
                    } else {
                      setCashReceived('');
                    }
                  }}
                  disabled={isProcessing}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1 transition-all ${selectedMethod === method.id
                    ? `bg-${method.color}-600/20 border-${method.color}-500 shadow-[0_0_15px_rgba(0,0,0,0.3)] transform scale-[1.02]`
                    : 'bg-slate-800 border-white/5 hover:bg-slate-700 hover:border-white/10'
                    } ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <span className="text-2xl">{method.icon}</span>
                  <span className={`font-bold text-sm ${selectedMethod === method.id ? 'text-white' : 'text-slate-400'
                    }`}>
                    {method.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Cash Input */}
          {selectedMethod === 'cash' && (
            <div className="space-y-3 animate-in slide-in-from-top-4 fade-in duration-300">
              <div>
                <label className="block text-sm text-slate-400 mb-1">Cash Received</label>
                <input
                  type="number"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  placeholder="Enter amount"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-3 text-white text-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                  autoFocus
                  disabled={isProcessing}
                />
              </div>

              {/* Quick Cash Buttons */}
              <div className="flex gap-2">
                {quickCashAmounts.map(amt => (
                  <button
                    key={amt}
                    onClick={() => setCashReceived(amt.toString())}
                    disabled={isProcessing}
                    className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition-all ${cashReceived === amt.toString()
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                      }`}
                  >
                    ₹{amt}
                  </button>
                ))}
              </div>

              {/* Change Display */}
              {parseFloat(cashReceived) >= total && (
                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-3 text-center">
                  <p className="text-sm text-emerald-400">Change to Return</p>
                  <p className="text-2xl font-bold text-emerald-400">₹{change.toFixed(2)}</p>
                </div>
              )}
            </div>
          )}

          {/* UPI QR Code */}
          {selectedMethod === 'upi' && (
            <div className="bg-white rounded-xl p-4 flex flex-col items-center justify-center shadow-lg animate-in zoom-in-95 duration-300">
              {/* UPI QR Code */}
              <div className="w-48 h-48 mb-2">
                <QRCode
                  value={`upi://pay?pa=${encodeURIComponent(paySettings.upi_address)}&pn=${encodeURIComponent(paySettings.upi_merchant_name || 'Merchant')}&am=${total.toFixed(2)}&cu=INR`}
                  size={192}
                  viewBox={`0 0 256 256`}
                  style={{ height: "100%", width: "100%" }}
                />
              </div>
              <p className="text-slate-900 font-bold mt-2 text-lg">₹{total.toFixed(2)}</p>
              <p className="text-slate-500 text-xs font-mono bg-slate-100 px-2 py-1 rounded">{paySettings.upi_address}</p>
            </div>
          )}

          {/* Card Instructions */}
          {selectedMethod === 'card' && (
            <div className="bg-slate-800 rounded-lg p-4 text-center">
              <p className="text-slate-400">
                Proceeds to Secure Gateway
              </p>
              <p className="text-xs text-slate-500 mt-1">Powered by Razorpay</p>
            </div>
          )}

          {/* Split Bill Info */}
          {selectedMethod === 'split' && (
            <div className="bg-amber-500/20 border border-amber-500/50 rounded-lg p-4 text-center">
              <p className="text-amber-400">Split bill feature</p>
              <p className="text-sm text-amber-300 mt-1">Coming soon</p>
            </div>
          )}

          {/* Borrow/Udhar Credit Info */}
          {selectedMethod === 'borrow' && (
            <div className="space-y-3 animate-in slide-in-from-top-4 fade-in duration-300">
              {!selectedCustomer ? (
                <div className="bg-yellow-500/20 border border-yellow-500/50 rounded-lg p-4 text-center">
                  <p className="text-yellow-400 font-medium">No customer selected</p>
                  <p className="text-sm text-yellow-300 mt-1">Please select a customer first to use credit</p>
                </div>
              ) : creditLoading ? (
                <div className="bg-slate-800 rounded-lg p-4 text-center">
                  <p className="text-slate-400 animate-pulse">Loading credit info...</p>
                </div>
              ) : creditError ? (
                <div className="bg-red-500/20 border border-red-500/50 rounded-lg p-4 text-center">
                  <p className="text-red-400 text-sm">{creditError}</p>
                </div>
              ) : creditInfo ? (
                <div className="bg-slate-800 rounded-lg p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">Customer</span>
                    <span className="text-white font-medium">{selectedCustomer.name}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">Credit Limit</span>
                    <span className="text-white">₹{creditInfo.credit_limit.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">Outstanding Balance</span>
                    <span className="text-orange-400">₹{creditInfo.outstanding_balance.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm border-t border-slate-700 pt-2">
                    <span className="text-slate-400">Available Credit</span>
                    <span className={`font-bold ${creditInfo.available_credit >= total ? 'text-emerald-400' : 'text-red-400'}`}>
                      ₹{creditInfo.available_credit.toFixed(2)}
                    </span>
                  </div>

                  {borrowExceedsLimit && (
                    <div className="bg-red-500/20 border border-red-500/50 rounded-lg p-3 text-center mt-2">
                      <p className="text-red-400 text-sm font-medium">
                        Exceeds credit limit by ₹{borrowExcessAmount.toFixed(2)}
                      </p>
                    </div>
                  )}

                  {!borrowExceedsLimit && (
                    <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-3 text-center mt-2">
                      <p className="text-emerald-400 text-sm">Credit available. Order will be on udhar.</p>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          )}

          {/* Tip Input (for cash, card, upi) */}
          {selectedMethod && ['cash', 'card', 'upi'].includes(selectedMethod) && (
            <div className="border-t border-slate-800 pt-3">
              <button
                onClick={() => setShowTipInput(!showTipInput)}
                className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
                disabled={isProcessing}
              >
                {showTipInput ? 'Hide tip options' : '+ Add tip'}
              </button>

              {showTipInput && (
                <div className="mt-2 space-y-2 animate-in slide-in-from-top-2 fade-in duration-200">
                  <div className="flex gap-2">
                    {quickTipAmounts.map(amt => (
                      <button
                        key={amt}
                        onClick={() => setTipAmount(amt === 0 ? '' : amt.toString())}
                        disabled={isProcessing}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${
                          (amt === 0 && !tipAmount) || tipAmount === amt.toString()
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                        }`}
                      >
                        {amt === 0 ? 'None' : `₹${amt}`}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    value={tipAmount}
                    onChange={(e) => setTipAmount(e.target.value)}
                    placeholder="Custom tip amount"
                    min="0"
                    disabled={isProcessing}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="p-4 border-t border-slate-800 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-3 bg-slate-800 rounded-lg text-white font-medium hover:bg-slate-700"
            disabled={isProcessing}
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={!selectedMethod || isProcessing || (selectedMethod === 'split') || paymentStatus === 'success' || (selectedMethod === 'borrow' && (!selectedCustomer || borrowExceedsLimit || creditLoading || !!creditError))}
            className="flex-1 py-3 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isProcessing || paymentStatus === 'processing' ? (
              <>
                <span className="animate-spin inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full"></span>
                Processing...
              </>
            ) : paymentStatus === 'success' ? (
              'Payment Confirmed'
            ) : (
              <>
                <span>💸</span>
                {selectedMethod === 'card' ? 'Pay via Gateway' : 'Payment Received'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
