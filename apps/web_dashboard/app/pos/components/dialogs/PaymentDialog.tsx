'use client';

import { useState } from 'react';
import RazorpayCheckout from './RazorpayCheckout';
import QRCode from 'react-qr-code';

type PaymentMethod = 'cash' | 'card' | 'upi' | 'split';

interface PaymentDialogProps {
  total: number;
  onConfirm: (method: PaymentMethod, cashReceived?: number, paymentId?: string) => void;
  onClose: () => void;
}

export default function PaymentDialog({ total, onConfirm, onClose }: PaymentDialogProps) {
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod | null>(null);
  const [cashReceived, setCashReceived] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showRazorpay, setShowRazorpay] = useState(false);

  const paymentMethods = [
    { id: 'cash' as PaymentMethod, label: 'Cash', icon: '💵', color: 'emerald' },
    { id: 'card' as PaymentMethod, label: 'Card', icon: '💳', color: 'blue' },
    { id: 'upi' as PaymentMethod, label: 'UPI (Verified)', icon: '📱', color: 'purple' },
    { id: 'split' as PaymentMethod, label: 'Split', icon: '✂️', color: 'amber' },
  ];

  const quickCashAmounts = [
    Math.ceil(total / 10) * 10,
    Math.ceil(total / 50) * 50,
    Math.ceil(total / 100) * 100,
    Math.ceil(total / 500) * 500,
  ].filter((v, i, a) => a.indexOf(v) === i && v >= total).slice(0, 4);

  const change = cashReceived ? parseFloat(cashReceived) - total : 0;

  async function handleConfirm() {
    if (!selectedMethod) return;

    // Validations
    if (selectedMethod === 'cash' && (!cashReceived || parseFloat(cashReceived) < total)) {
      alert('Insufficient cash received');
      return;
    }

    // Razorpay Flow (Card Only)
    if (selectedMethod === 'card') {
      setShowRazorpay(true);
      return;
    }

    // Cash or UPI Manual Confirm
    if (selectedMethod === 'upi' || selectedMethod === 'cash') {
      // Proceed to manual confirmation below
    }

    // Cash processing
    setIsProcessing(true);
    await new Promise(resolve => setTimeout(resolve, 800));
    onConfirm(selectedMethod, parseFloat(cashReceived) || undefined);
  }

  function handlePaymentSuccess(paymentId: string) {
    if (selectedMethod) {
      onConfirm(selectedMethod, undefined, paymentId);
    }
  }

  function handlePaymentFailure(error: any) {
    setShowRazorpay(false);
    alert(`Payment Failed: ${error.description || 'Unknown error'}`);
  }

  if (showRazorpay) {
    return (
      <RazorpayCheckout
        amount={total}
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
          <p className="text-2xl font-bold text-indigo-400 mt-1">₹{total.toFixed(2)}</p>
        </div>

        <div className="p-4 space-y-4">
          {/* Payment Method Selection */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">Select Payment Method</label>
            <div className="grid grid-cols-2 gap-3">
              {paymentMethods.map(method => (
                <button
                  key={method.id}
                  onClick={() => {
                    setSelectedMethod(method.id);
                    if (method.id === 'cash') {
                      setCashReceived(total.toString());
                    } else {
                      setCashReceived('');
                    }
                  }}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1 transition-all ${selectedMethod === method.id
                    ? `bg-${method.color}-600/20 border-${method.color}-500 shadow-[0_0_15px_rgba(0,0,0,0.3)] transform scale-[1.02]`
                    : 'bg-slate-800 border-white/5 hover:bg-slate-700 hover:border-white/10'
                    }`}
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
                />
              </div>

              {/* Quick Cash Buttons */}
              <div className="flex gap-2">
                {quickCashAmounts.map(amount => (
                  <button
                    key={amount}
                    onClick={() => setCashReceived(amount.toString())}
                    className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition-all ${cashReceived === amount.toString()
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                      }`}
                  >
                    ₹{amount}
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
                  value={`upi://pay?pa=paytm.s1zbjqx@pty&pn=Urban%20Feast&am=${total.toFixed(2)}&cu=INR`}
                  size={192}
                  viewBox={`0 0 256 256`}
                  style={{ height: "100%", width: "100%" }}
                />
              </div>
              <p className="text-slate-900 font-bold mt-2 text-lg">₹{total.toFixed(2)}</p>
              <p className="text-slate-500 text-xs font-mono bg-slate-100 px-2 py-1 rounded">paytm.s1zbjqx@pty</p>
            </div>
          )}

          {/* Card Instructions */}
          {selectedMethod === 'card' && (
            <div className="bg-slate-800 rounded-lg p-4 text-center">
              <p className="text-slate-400">
                Proceeds to Secure Gateway
              </p>
            </div>
          )}

          {/* Split Bill Info */}
          {selectedMethod === 'split' && (
            <div className="bg-amber-500/20 border border-amber-500/50 rounded-lg p-4 text-center">
              <p className="text-amber-400">Split bill feature</p>
              <p className="text-sm text-amber-300 mt-1">Coming soon</p>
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
            disabled={!selectedMethod || isProcessing || (selectedMethod === 'split')}
            className="flex-1 py-3 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isProcessing ? (
              <>
                <span className="animate-spin">⏳</span>
                Processing...
              </>
            ) : (
              <>
                <span>💸</span>
                Payment Received
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
