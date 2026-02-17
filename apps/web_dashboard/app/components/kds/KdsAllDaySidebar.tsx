'use client';

import { useEffect, useState } from 'react';
import { X, RefreshCw } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';

const OUTLET_ID = '11111111-1111-1111-1111-111111111111';

interface ProductCount {
  product_name: string;
  total_qty: number;
}

interface KdsAllDaySidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function KdsAllDaySidebar({ isOpen, onClose }: KdsAllDaySidebarProps) {
  const [products, setProducts] = useState<ProductCount[]>([]);
  const [loading, setLoading] = useState(false);
  const [totalOrders, setTotalOrders] = useState(0);

  useEffect(() => {
    if (isOpen) {
      fetchAllDaySummary();
    }
  }, [isOpen]);

  async function fetchAllDaySummary() {
    setLoading(true);
    try {
      // Get today's start in local timezone
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      // Fetch all orders for today (all statuses)
      const { data: orders, error } = await supabase
        .from('orders')
        .select('id, order_items(product_name, quantity)')
        .eq('outlet_id', OUTLET_ID)
        .gte('created_at', todayStart.toISOString());

      if (error) {
        console.error('[AllDaySummary] Fetch error:', error);
        return;
      }

      setTotalOrders(orders?.length || 0);

      // Aggregate product quantities
      const counts: Record<string, number> = {};
      for (const order of orders || []) {
        for (const item of (order as any).order_items || []) {
          const name = item.product_name || 'Unknown';
          counts[name] = (counts[name] || 0) + (item.quantity || 1);
        }
      }

      const sorted = Object.entries(counts)
        .map(([product_name, total_qty]) => ({ product_name, total_qty }))
        .sort((a, b) => b.total_qty - a.total_qty);

      setProducts(sorted);
    } catch (err) {
      console.error('[AllDaySummary] Error:', err);
    } finally {
      setLoading(false);
    }
  }

  if (!isOpen) return null;

  const totalItems = products.reduce((sum, p) => sum + p.total_qty, 0);

  return (
    <div className="fixed right-0 top-0 bottom-0 w-80 bg-slate-900 border-l border-white/10 shadow-2xl z-30 overflow-y-auto">
      <div className="sticky top-0 bg-slate-900 border-b border-white/10 p-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-white">All Day Summary</h2>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchAllDaySummary}
            disabled={loading}
            className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 text-slate-400 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="px-4 py-3 border-b border-white/5 flex gap-4">
        <div className="text-center flex-1">
          <div className="text-xl font-bold text-white">{totalOrders}</div>
          <div className="text-xs text-slate-500">Orders</div>
        </div>
        <div className="text-center flex-1">
          <div className="text-xl font-bold text-white">{products.length}</div>
          <div className="text-xs text-slate-500">Products</div>
        </div>
        <div className="text-center flex-1">
          <div className="text-xl font-bold text-white">{totalItems}</div>
          <div className="text-xs text-slate-500">Items</div>
        </div>
      </div>

      <div className="p-4 space-y-2">
        {loading && products.length === 0 ? (
          <div className="text-center py-8 text-slate-500">Loading...</div>
        ) : products.length === 0 ? (
          <div className="text-center py-8 text-slate-500">No items yet today</div>
        ) : (
          products.map(({ product_name, total_qty }) => (
            <div
              key={product_name}
              className="bg-slate-800 rounded-lg p-3 flex items-center justify-between"
            >
              <span className="text-white font-medium">{product_name}</span>
              <span className="text-2xl font-bold text-indigo-400">{total_qty}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
