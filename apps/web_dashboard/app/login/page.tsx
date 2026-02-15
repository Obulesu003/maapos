"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Lock, Phone, ArrowRight, Loader2, Building2 } from 'lucide-react';
import Link from 'next/link';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../lib/auth-context';

// Prevent static generation for this page (uses client-side auth context)
export const dynamic = 'force-dynamic';

export default function LoginPage() {
  const router = useRouter();
  const { setCurrentOutlet } = useAuth();
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [outlets, setOutlets] = useState<{ id: string; name: string }[]>([]);
  const [selectedOutlet, setSelectedOutlet] = useState<string>('');
  const [showOutletSelector, setShowOutletSelector] = useState(false);
  const [authenticatedUser, setAuthenticatedUser] = useState<any>(null);

  // Fetch available outlets
  const fetchOutlets = async () => {
    try {
      const { data, error } = await supabase
        .from('outlets')
        .select('id, name')
        .order('name');

      if (!error && data) {
        setOutlets(data);
        // Auto-select if only one outlet
        if (data.length === 1) {
          setSelectedOutlet(data[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to fetch outlets:', err);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      // Use the new Supabase-backed API login function
      const { login } = await import('../lib/api');
      const res = await login(phone, pin, '11111111-1111-1111-1111-111111111111');

      if (res.success) {
        setAuthenticatedUser(res.user);

        // Fetch outlets for selection
        await fetchOutlets();
        setShowOutletSelector(true);
      } else {
        setError('Login failed');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Login failed. Please check your credentials.');
      setIsLoading(false);
    }
  };

  const handleOutletSelection = () => {
    if (!selectedOutlet) {
      setError('Please select an outlet');
      return;
    }

    const outlet = outlets.find(o => o.id === selectedOutlet);
    if (outlet) {
      setCurrentOutlet(outlet);
    }

    // Force refresh to ensure cookies/auth headers are picked up by Server Components/Middleware immediately
    router.refresh();

    // Redirect based on role
    if (authenticatedUser?.role === 'kds') {
      router.push('/kds-display');
    } else if (authenticatedUser?.role === 'waiter' || authenticatedUser?.role === 'captain') {
      router.push('/pos');
    } else {
      router.push('/');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-md bg-slate-900/50 backdrop-blur-xl border border-white/10 rounded-3xl p-8 shadow-2xl">

        <div className="flex flex-col items-center mb-8">
          <div className="w-24 h-24 relative mb-4">
            <Image
              src="/logo.png"
              alt="Urban Feast Logo"
              fill
              className="object-contain rounded-full"
            />
          </div>
          <h1 className="text-3xl font-bold text-white font-display text-center">
            Urban Feast
          </h1>
          <p className="text-slate-400 mt-2">Enterprise Dashboard</p>
        </div>

        {!showOutletSelector ? (
          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-300">Username / Phone</label>
              <div className="relative">
                <Phone className="absolute left-4 top-3.5 h-5 w-5 text-slate-500" />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-3 pl-12 pr-4 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all outline-none placeholder:text-slate-600"
                  placeholder="Enter username"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-300">Password</label>
              <div className="relative">
                <Lock className="absolute left-4 top-3.5 h-5 w-5 text-slate-500" />
                <input
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-3 pl-12 pr-4 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all outline-none placeholder:text-slate-600"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm text-center">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold py-3.5 rounded-xl transition-all shadow-lg shadow-indigo-500/20 flex items-center justify-center gap-2 group disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  Sign In
                  <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>
        ) : (
          <div className="space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-300">Select Outlet</label>
              <div className="relative">
                <Building2 className="absolute left-4 top-3.5 h-5 w-5 text-slate-500" />
                <select
                  value={selectedOutlet}
                  onChange={(e) => setSelectedOutlet(e.target.value)}
                  className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-3 pl-12 pr-4 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all outline-none appearance-none"
                  required
                >
                  <option value="">Choose an outlet</option>
                  {outlets.map((outlet) => (
                    <option key={outlet.id} value={outlet.id}>
                      {outlet.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm text-center">
                {error}
              </div>
            )}

            <button
              onClick={handleOutletSelection}
              disabled={!selectedOutlet}
              className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold py-3.5 rounded-xl transition-all shadow-lg shadow-indigo-500/20 flex items-center justify-center gap-2 group disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Continue
              <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        )}

        <div className="mt-8 text-center">
          <p className="text-slate-500 text-sm">
            Protected by Azure Enterprise Security
          </p>
        </div>
      </div>
    </div>
  );
}
