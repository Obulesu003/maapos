'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { getStations, getKdsOrders, updateKdsOrderStatus, login, type KitchenStation } from '../../lib/api';
import type { KdsOrder, KdsOrderItem } from '../../lib/kds-types';

// ── Urgency helpers ──────────────────────────────────────────────
function getUrgency(createdAt: string, targetTatMinutes: number): 'green' | 'yellow' | 'red' {
  const diffMs = Date.now() - new Date(createdAt).getTime();
  const ratio = targetTatMinutes > 0 ? diffMs / 60000 / targetTatMinutes : 0;
  if (ratio < 0.5) return 'green';
  if (ratio <= 1) return 'yellow';
  return 'red';
}

const URGENCY_BORDER: Record<string, string> = {
  green: 'border-emerald-500/40',
  yellow: 'border-amber-500/60',
  red: 'border-red-500',
};

const URGENCY_TIMER: Record<string, string> = {
  green: 'text-emerald-400',
  yellow: 'text-amber-400',
  red: 'text-red-400',
};

// ── PIN Login Screen ─────────────────────────────────────────────
function KdsPinLogin({ onLogin }: { onLogin: () => void }) {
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
    <div className="fixed inset-0 bg-slate-950 flex items-center justify-center">
      <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-700/50 rounded-3xl p-10 w-full max-w-sm shadow-2xl">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-indigo-600/20 flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-white">Kitchen Display</h1>
          <p className="text-slate-400 text-sm mt-1">Enter PIN to access</p>
        </div>

        {/* PIN dots */}
        <div className="flex justify-center gap-3 mb-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className={`w-4 h-4 rounded-full transition-all ${
                i < pin.length ? 'bg-indigo-500 scale-110' : 'bg-slate-700'
              }`}
            />
          ))}
        </div>

        {error && (
          <div className="text-red-400 text-sm text-center mb-4 bg-red-500/10 rounded-lg py-2">
            {error}
          </div>
        )}

        {/* Numpad */}
        <div className="grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((key) =>
            key === '' ? (
              <div key="empty" />
            ) : (
              <button
                key={key}
                onClick={() => (key === '⌫' ? handleDelete() : handleDigit(key))}
                className="h-16 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-white text-2xl font-semibold transition-all active:scale-95"
              >
                {key}
              </button>
            )
          )}
        </div>

        <button
          onClick={handleSubmit}
          disabled={pin.length < 4 || isLoading}
          className="w-full mt-6 py-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isLoading ? 'Verifying...' : 'Unlock KDS'}
        </button>
      </div>
    </div>
  );
}

// ── Order Card ───────────────────────────────────────────────────
function KdsCard({
  order,
  targetTat,
  onBumpItem,
  onBumpOrder,
}: {
  order: KdsOrder;
  targetTat: number;
  onBumpItem: (orderId: string, itemId: string) => void;
  onBumpOrder: (orderId: string) => void;
}) {
  const [elapsed, setElapsed] = useState('');
  const [urgency, setUrgency] = useState<'green' | 'yellow' | 'red'>('green');

  useEffect(() => {
    function tick() {
      const diffMs = Date.now() - new Date(order.createdAt).getTime();
      const totalSec = Math.max(0, Math.floor(diffMs / 1000));
      const mins = Math.floor(totalSec / 60);
      const secs = totalSec % 60;
      setElapsed(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
      setUrgency(getUrgency(order.createdAt, targetTat));
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [order.createdAt, targetTat]);

  const isRush = order.priority === 'rush';
  const pendingItems = order.items.filter((i) => i.status !== 'ready');

  return (
    <div
      className={`bg-slate-900/80 backdrop-blur-sm rounded-xl border-2 overflow-hidden ${
        isRush ? 'border-red-500 shadow-lg shadow-red-500/20' : URGENCY_BORDER[urgency]
      }`}
    >
      {/* Header */}
      <div className={`px-4 py-3 flex items-center justify-between ${isRush ? 'bg-red-500/20' : 'bg-slate-800/60'}`}>
        <div className="flex items-center gap-3">
          <span className="text-2xl font-bold text-white">#{order.orderNumber}</span>
          {order.tableNumber && (
            <span className="bg-slate-700/80 px-2 py-1 rounded text-sm text-slate-300 font-medium">
              T{order.tableNumber}
            </span>
          )}
          {isRush && (
            <span className="bg-red-500 text-white px-2 py-1 rounded text-xs font-bold uppercase tracking-wider animate-pulse">
              RUSH
            </span>
          )}
        </div>
        <span className={`text-lg font-mono font-bold ${URGENCY_TIMER[urgency]}`}>{elapsed}</span>
      </div>

      {/* Items */}
      <div className="p-3 space-y-2">
        {order.items.map((item) => (
          <button
            key={item.id}
            onClick={() => onBumpItem(order.id, item.id)}
            className={`w-full flex items-center gap-3 p-3 rounded-lg transition-all active:scale-[0.98] min-h-[48px] text-left ${
              item.status === 'ready'
                ? 'bg-emerald-900/30 border-l-4 border-emerald-500'
                : item.status === 'preparing'
                ? 'bg-amber-900/30 border-l-4 border-amber-500'
                : 'bg-slate-800/80'
            }`}
          >
            <span className={`text-lg font-bold min-w-[40px] ${
              item.status === 'ready' ? 'text-emerald-400' : item.status === 'preparing' ? 'text-amber-400' : 'text-white'
            }`}>
              {item.quantity}x
            </span>
            <div className="flex-1 min-w-0">
              <p className={`text-lg font-medium truncate ${
                item.status === 'ready' ? 'text-emerald-400 line-through' : item.status === 'preparing' ? 'text-amber-300' : 'text-white'
              }`}>
                {item.productName}
              </p>
              {item.modifiers && item.modifiers.length > 0 && (
                <p className="text-sm text-slate-400">{item.modifiers.join(', ')}</p>
              )}
              {item.notes && <p className="text-sm text-amber-400 mt-0.5">{item.notes}</p>}
            </div>
            <span className={`text-xs px-2 py-1 rounded font-bold uppercase ${
              item.status === 'ready' ? 'bg-emerald-500/20 text-emerald-400'
                : item.status === 'preparing' ? 'bg-amber-500/20 text-amber-400'
                : 'bg-slate-700 text-slate-400'
            }`}>
              {item.status}
            </span>
          </button>
        ))}
      </div>

      {/* Bump All */}
      <div className="px-3 pb-3">
        <button
          onClick={() => onBumpOrder(order.id)}
          disabled={pendingItems.length === 0}
          className={`w-full py-4 rounded-xl font-bold text-lg transition-all min-h-[48px] ${
            pendingItems.length === 0
              ? 'bg-emerald-600/30 text-emerald-400 cursor-default'
              : 'bg-indigo-600 text-white hover:bg-indigo-500 active:scale-[0.98]'
          }`}
        >
          {pendingItems.length === 0 ? 'Complete' : `Bump All (${pendingItems.length})`}
        </button>
      </div>
    </div>
  );
}

// ── Main KDS Display ─────────────────────────────────────────────
function KdsDisplayContent() {
  const [stations, setStations] = useState<KitchenStation[]>([]);
  const [selectedStation, setSelectedStation] = useState('all');
  const [orders, setOrders] = useState<KdsOrder[]>([]);
  const [isConnected, setIsConnected] = useState(true);
  const pollRef = useRef<ReturnType<typeof setInterval>>();

  // Load stations
  useEffect(() => {
    getStations()
      .then((data) => setStations(data.filter((s) => s.isActive)))
      .catch(() => {});
  }, []);

  // Poll for orders
  const fetchOrders = useCallback(async () => {
    try {
      const fresh = await getKdsOrders(selectedStation === 'all' ? undefined : selectedStation);
      setOrders(fresh);
      setIsConnected(true);
    } catch {
      setIsConnected(false);
    }
  }, [selectedStation]);

  useEffect(() => {
    fetchOrders();
    pollRef.current = setInterval(fetchOrders, 5000);
    return () => clearInterval(pollRef.current);
  }, [fetchOrders]);

  // Sort: rush first, then by time
  const sortedOrders = [...orders].sort((a, b) => {
    if (a.priority === 'rush' && b.priority !== 'rush') return -1;
    if (b.priority === 'rush' && a.priority !== 'rush') return 1;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  function getTargetTat(): number {
    if (selectedStation === 'all') {
      const avg = stations.reduce((s, st) => s + st.targetTatMinutes, 0) / (stations.length || 1);
      return avg || 10;
    }
    return stations.find((s) => s.name === selectedStation)?.targetTatMinutes ?? 10;
  }

  // Cycle item status
  const cycleItemStatus = useCallback(async (orderId: string, itemId: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    const item = order.items.find((i) => i.id === itemId);
    if (!item) return;

    const next: Record<KdsOrderItem['status'], KdsOrderItem['status']> = {
      pending: 'preparing',
      preparing: 'ready',
      ready: 'ready',
    };
    const newStatus = next[item.status];
    if (newStatus === item.status) return;

    // Optimistic UI
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? { ...o, items: o.items.map((i) => (i.id === itemId ? { ...i, status: newStatus } : i)) }
          : o
      )
    );

    try {
      await updateKdsOrderStatus(orderId, itemId, newStatus);
    } catch {
      fetchOrders();
    }

    // Auto-remove if all ready
    const updated = orders.find((o) => o.id === orderId);
    if (updated) {
      const allReady = updated.items.every((i) => (i.id === itemId ? newStatus === 'ready' : i.status === 'ready'));
      if (allReady) {
        setOrders((prev) => prev.filter((o) => o.id !== orderId));
      }
    }
  }, [orders, fetchOrders]);

  // Bump entire order
  const bumpOrder = useCallback(async (orderId: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    const pending = order.items.filter((i) => i.status !== 'ready');
    if (pending.length === 0) return;

    // Optimistic
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? { ...o, items: o.items.map((i) => ({ ...i, status: 'ready' as const })) }
          : o
      )
    );

    try {
      await Promise.all(pending.map((item) => updateKdsOrderStatus(orderId, item.id, 'ready')));
    } catch {
      fetchOrders();
    }

    // Remove
    setTimeout(() => setOrders((prev) => prev.filter((o) => o.id !== orderId)), 300);
  }, [orders, fetchOrders]);

  // Fullscreen toggle
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  // Clock
  const [clock, setClock] = useState('');
  useEffect(() => {
    function updateClock() {
      setClock(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }
    updateClock();
    const id = setInterval(updateClock, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="fixed inset-0 bg-slate-950 text-white flex flex-col overflow-hidden">
      {/* Minimal header */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold">Kitchen Display</h1>
          <span className={`w-3 h-3 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
        </div>
        <div className="flex items-center gap-4">
          <span className="text-slate-400 text-sm">
            {sortedOrders.length} active order{sortedOrders.length !== 1 ? 's' : ''}
          </span>
          <span className="text-slate-500 font-mono text-sm">{clock}</span>
          <button
            onClick={toggleFullscreen}
            className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
            title="Fullscreen (F)"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            </svg>
          </button>
          <button
            onClick={fetchOrders}
            className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
            title="Refresh"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </div>
      </div>

      {/* Station tabs */}
      <div className="flex gap-2 px-4 py-3 overflow-x-auto bg-slate-900/50 border-b border-slate-800 scrollbar-none shrink-0">
        <button
          onClick={() => setSelectedStation('all')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium whitespace-nowrap transition-all ${
            selectedStation === 'all'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/25'
              : 'bg-slate-800/60 text-slate-400 hover:bg-slate-700 hover:text-white'
          }`}
        >
          All Stations
        </button>
        {stations.map((station) => (
          <button
            key={station.id}
            onClick={() => setSelectedStation(station.name)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium whitespace-nowrap transition-all ${
              selectedStation === station.name
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/25'
                : 'bg-slate-800/60 text-slate-400 hover:bg-slate-700 hover:text-white'
            }`}
          >
            {station.emoji && <span>{station.emoji}</span>}
            {station.name}
          </button>
        ))}
      </div>

      {/* Orders grid */}
      <div className="flex-1 overflow-y-auto p-4">
        {sortedOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-500">
            <svg className="w-16 h-16 mb-4 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <p className="text-xl font-medium">No pending orders</p>
            <p className="text-sm text-slate-600 mt-1">Orders will appear here automatically</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {sortedOrders.map((order) => (
              <KdsCard
                key={order.id}
                order={order}
                targetTat={getTargetTat()}
                onBumpItem={cycleItemStatus}
                onBumpOrder={bumpOrder}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Page Entry Point ─────────────────────────────────────────────
export default function KdsDisplayPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // Check if already logged in with KDS role
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('maa_user');
      if (stored) {
        try {
          const user = JSON.parse(stored);
          if (user.role === 'kds' || user.role === 'admin' || user.role === 'manager') {
            setIsAuthenticated(true);
          }
        } catch {}
      }
    }
  }, []);

  if (!isAuthenticated) {
    return <KdsPinLogin onLogin={() => setIsAuthenticated(true)} />;
  }

  return <KdsDisplayContent />;
}
