'use client';

import { useState } from 'react';
import { Lock, LogIn } from 'lucide-react';

interface KdsPinLoginProps {
  onLogin: () => void;
}

export default function KdsPinLogin({ onLogin }: KdsPinLoginProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      // For now, simple PIN check (1234)
      // TODO: Integrate with kitchen_staff table
      if (pin === '1234' || pin === '0000') {
        localStorage.setItem('kds_authenticated', 'true');
        onLogin();
      } else {
        setError('Invalid PIN');
      }
    } catch (err) {
      setError('Login failed');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-white/10 rounded-2xl p-8 shadow-2xl">
        <div className="flex flex-col items-center mb-8">
          <div className="w-20 h-20 bg-indigo-600 rounded-full flex items-center justify-center mb-4">
            <Lock className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white">Kitchen Display</h1>
          <p className="text-slate-400 mt-2">Enter your PIN to continue</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              placeholder="Enter 4-digit PIN"
              className="w-full bg-slate-800 border border-slate-700 rounded-xl py-4 px-6 text-white text-2xl text-center tracking-widest focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all outline-none"
              maxLength={4}
              autoFocus
              required
            />
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-red-400 text-sm text-center">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={pin.length < 4 || isLoading}
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-4 rounded-xl transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <span className="animate-spin">⏳</span>
            ) : (
              <>
                <LogIn className="w-5 h-5" />
                <span>Login to KDS</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-slate-500">
          Default PIN: 1234 or 0000
        </div>
      </div>
    </div>
  );
}
