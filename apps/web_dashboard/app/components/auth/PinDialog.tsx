'use client';

import { useState, useRef, useEffect } from 'react';

interface PinDialogProps {
  title?: string;
  message?: string;
  onVerify: (pin: string) => Promise<boolean>;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function PinDialog({ 
  title = 'PIN Verification', 
  message = 'Enter your 4-digit PIN to continue',
  onVerify, 
  onClose,
  onSuccess 
}: PinDialogProps) {
  const [pin, setPin] = useState(['', '', '', '']);
  const [error, setError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  function handleChange(index: number, value: string) {
    if (!/^\d*$/.test(value)) return;

    const newPin = [...pin];
    newPin[index] = value.slice(-1);
    setPin(newPin);
    setError('');

    // Move to next input
    if (value && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto-submit when complete
    if (index === 3 && value) {
      const fullPin = [...newPin.slice(0, 3), value.slice(-1)].join('');
      if (fullPin.length === 4) {
        verifyPin(fullPin);
      }
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent) {
    if (e.key === 'Backspace' && !pin[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  async function verifyPin(fullPin: string) {
    setIsVerifying(true);
    setError('');

    try {
      const isValid = await onVerify(fullPin);
      if (isValid) {
        onSuccess?.();
        onClose();
      } else {
        setError('Incorrect PIN. Please try again.');
        setPin(['', '', '', '']);
        inputRefs.current[0]?.focus();
      }
    } catch (err) {
      setError('Verification failed. Please try again.');
      setPin(['', '', '', '']);
      inputRefs.current[0]?.focus();
    } finally {
      setIsVerifying(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 rounded-2xl w-full max-w-sm border border-slate-800 shadow-xl">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 text-center">
          <h2 className="text-lg font-bold text-white">{title}</h2>
          <p className="text-sm text-slate-400 mt-1">{message}</p>
        </div>

        {/* PIN Input */}
        <div className="p-6">
          <div className="flex justify-center gap-3 mb-4">
            {pin.map((digit, index) => (
              <input
                key={index}
                ref={(el) => { inputRefs.current[index] = el; }}
                type="password"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                disabled={isVerifying}
                className="w-14 h-14 bg-slate-800 border-2 border-slate-700 rounded-xl text-center text-2xl font-bold text-white focus:border-indigo-500 focus:outline-none disabled:opacity-50"
              />
            ))}
          </div>

          {/* Error Message */}
          {error && (
            <p className="text-red-400 text-sm text-center mb-4">{error}</p>
          )}

          {/* Loading Indicator */}
          {isVerifying && (
            <div className="flex justify-center">
              <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-indigo-500"></div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="p-4 border-t border-slate-800">
          <button
            onClick={onClose}
            disabled={isVerifying}
            className="w-full py-3 bg-slate-800 rounded-lg text-white font-medium hover:bg-slate-700 disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
