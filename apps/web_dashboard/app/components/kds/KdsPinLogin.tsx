'use client';

import { useState, useEffect } from 'react';
import { login } from '../../lib/api';

interface KdsPinLoginProps {
  onLogin: () => void;
}

export default function KdsPinLogin({ onLogin }: KdsPinLoginProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleDigit = (d: string) => {
    if (pin.length < 6) setPin(pin + d);
  };

  const handleDelete = () => setPin(pin.slice(0, -1));

  const handleSubmit = async () => {
    if (pin.length < 4) return;
    setIsLoading(true);
    setError('');
    try {
      const res = await login('kds', pin, '11111111-1111-1111-1111-111111111111');
      if (res.success && (res.user.role === 'kds' || res.user.role === 'admin' || res.user.role === 'manager')) {
        onLogin();
      } else {
        setError('Access denied. KDS role required.');
      }
    } catch {
      setError('Invalid PIN');
    } finally {
      setIsLoading(false);
    }
  };

  // Keyboard support
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key >= '0' && e.key <= '9') handleDigit(e.key);
      else if (e.key === 'Backspace') handleDelete();
      else if (e.key === 'Enter') handleSubmit();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  return (
    <div className="fixed inset-0 bg-slate-950 flex items-center justify-between">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] rounded-full bg-indigo-900/10 blur-3xl opacity-50 animate-pulse" />
        <div className="absolute top-[40%] -right-[10%] w-[40%] h-[60%] rounded-full bg-emerald-900/10 blur-3xl opacity-30" />
      </div>

      <div className="relative z-10 w-full h-full flex items-center justify-center p-4">
        <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-700/50 rounded-3xl p-8 w-full max-w-sm shadow-2xl">
          <div className="text-center mb-8">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-indigo-600/20 flex items-center justify-center mb-4 border border-indigo-500/30 shadow-[0_0_15px_rgba(79,70,229,0.2)]">
              <svg className="w-8 h-8 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Kitchen Display</h1>
            <p className="text-slate-400 text-sm mt-1">Enter PIN to access station</p>
          </div>

          {/* PIN dots */}
          <div className="flex justify-center gap-4 mb-8">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className={`w-4 h-4 rounded-full transition-all duration-300 ${
                  i < pin.length 
                    ? 'bg-indigo-500 scale-110 shadow-[0_0_10px_rgba(99,102,241,0.5)]' 
                    : 'bg-slate-800 border border-slate-700'
                }`}
              />
            ))}
          </div>

          {error && (
            <div className="text-red-400 text-sm text-center mb-6 bg-red-500/10 border border-red-500/20 rounded-lg py-2 animate-shake">
              {error}
            </div>
          )}

          {/* Numpad */}
          <div className="grid grid-cols-3 gap-3">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((key, idx) =>
              key === '' ? (
                <div key={`empty-${idx}`} />
              ) : (
                <button
                  key={key}
                  onClick={() => (key === '⌫' ? handleDelete() : handleDigit(key))}
                  className="h-16 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-white text-2xl font-semibold transition-all active:scale-95 border border-slate-700/50 hover:border-slate-600 shadow-lg"
                >
                  {key}
                </button>
              )
            )}
          </div>

          <button
            onClick={handleSubmit}
            disabled={pin.length < 4 || isLoading}
            className="w-full mt-8 py-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_4px_14px_0_rgba(79,70,229,0.39)] hover:shadow-[0_6px_20px_rgba(79,70,229,0.23)] hover:-translate-y-0.5"
          >
            {isLoading ? (
              <div className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Verifying...</span>
              </div>
            ) : (
              'Unlock KDS'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
