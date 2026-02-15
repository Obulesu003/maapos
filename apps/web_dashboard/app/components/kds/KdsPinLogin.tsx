'use client';

import { useState } from 'react';
import { Lock, AlertCircle, User } from 'lucide-react';
import { authenticateStation, type KdsSession } from '../../lib/kds-auth';

interface KdsPinLoginProps {
  onLogin: (session: KdsSession) => void;
}

export default function KdsPinLogin({ onLogin }: KdsPinLoginProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const session = await authenticateStation(pin);

      if (session) {
        onLogin(session);
      } else {
        setError('Invalid PIN. Please try again.');
        setPin('');
      }
    } catch (error) {
      console.error('[KdsPinLogin] Auth error:', error);
      setError('Authentication failed. Please try again.');
      setPin('');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePinInput = (digit: string) => {
    if (pin.length < 4) {
      setPin(pin + digit);
      setError('');
    }
  };

  const handleClear = () => {
    setPin('');
    setError('');
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-indigo-600 rounded-full mb-4">
            <Lock className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">Kitchen Display System</h1>
          <p className="text-slate-400">Enter your station PIN to continue</p>
        </div>

        {/* Login Form */}
        <div className="bg-slate-900 rounded-2xl shadow-2xl border border-slate-800 p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* PIN Display */}
            <div className="relative">
              <div className="flex items-center justify-center gap-3 mb-6">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className={`w-14 h-14 rounded-xl border-2 flex items-center justify-center text-2xl font-bold transition-all ${
                      pin.length > i
                        ? 'border-indigo-500 bg-indigo-500/20 text-white'
                        : 'border-slate-700 bg-slate-800 text-slate-600'
                    }`}
                  >
                    {pin.length > i ? '•' : ''}
                  </div>
                ))}
              </div>

              {/* Error Message */}
              {error && (
                <div className="flex items-center gap-2 text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg p-3 mb-4">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            {/* Numeric Keypad */}
            <div className="grid grid-cols-3 gap-3">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handlePinInput(digit.toString())}
                  disabled={pin.length >= 4}
                  className="h-16 bg-slate-800 hover:bg-slate-700 disabled:bg-slate-800 disabled:opacity-50 text-white text-xl font-semibold rounded-xl transition-colors border border-slate-700 hover:border-slate-600"
                >
                  {digit}
                </button>
              ))}

              <button
                type="button"
                onClick={handleClear}
                className="h-16 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white text-sm font-medium rounded-xl transition-colors border border-slate-700 hover:border-slate-600"
              >
                Clear
              </button>

              <button
                type="button"
                onClick={() => handlePinInput('0')}
                disabled={pin.length >= 4}
                className="h-16 bg-slate-800 hover:bg-slate-700 disabled:bg-slate-800 disabled:opacity-50 text-white text-xl font-semibold rounded-xl transition-colors border border-slate-700 hover:border-slate-600"
              >
                0
              </button>

              <button
                type="submit"
                disabled={pin.length !== 4 || isLoading}
                className="h-16 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors disabled:cursor-not-allowed"
              >
                {isLoading ? 'Logging in...' : 'Login'}
              </button>
            </div>
          </form>
        </div>

        {/* Station Guide */}
        <div className="mt-6 bg-slate-900/50 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-3">
            <User className="w-4 h-4" />
            <span className="font-medium">Default PINs:</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="text-slate-500">
              <span className="text-indigo-400 font-mono">0000</span> - Admin
            </div>
            <div className="text-slate-500">
              <span className="text-indigo-400 font-mono">1111</span> - Expo (Central)
            </div>
            <div className="text-slate-500">
              <span className="text-indigo-400 font-mono">2222</span> - Grill
            </div>
            <div className="text-slate-500">
              <span className="text-indigo-400 font-mono">3333</span> - Fryer
            </div>
            <div className="text-slate-500">
              <span className="text-indigo-400 font-mono">4444</span> - Salad
            </div>
            <div className="text-slate-500">
              <span className="text-indigo-400 font-mono">5555</span> - Dessert
            </div>
            <div className="text-slate-500">
              <span className="text-indigo-400 font-mono">6666</span> - Drinks
            </div>
            <div className="text-slate-500">
              <span className="text-indigo-400 font-mono">7777</span> - Pizza
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
