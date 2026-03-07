'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { getOrdersPaged, updateOrderStatus, Page, Order } from '../../lib/api';
import { Pagination } from '../../components/Pagination';

const PAGE_SIZE = 30;

function playAlert() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const beep = (freq: number, start: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.5, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + 0.25);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + 0.3);
    };
    beep(880, 0);
    beep(1100, 0.3);
    beep(880, 0.6);
  } catch (e) { /* audio blocked */ }
}

function fmt(date: string) {
  const d = new Date(date);
  return {
    time: d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
    date: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    full: d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }),
    ago: (() => {
      const diff = Math.floor((Date.now() - d.getTime()) / 1000);
      if (diff < 60) return `${diff}s ago`;
      if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
      return `${Math.floor(diff / 3600)}h ago`;
    })(),
  };
}

function statusColor(s: string) {
  switch (s) {
    case 'completed': return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
    case 'pending':   return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
    case 'cancelled': return 'bg-red-500/20 text-red-400 border-red-500/30';
    case 'preparing': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    default:          return 'bg-slate-500/20 text-slate-400 border-slate-500/30';
  }
}

function typeIcon(t: string) {
  switch (t) {
    case 'dine_in':    return '🍽️';
    case 'takeaway':   return '🥡';
    case 'delivery':   return '🛵';
    case 'aggregator': return '📱';
    default:           return '📋';
  }
}

export default function OrdersPage() {
  const [ordersPage, setOrdersPage]   = useState<Page<Order> | null>(null);
  const [newOrders, setNewOrders]     = useState<Order[]>([]);
  const [isLoading, setIsLoading]     = useState(true);
  const [loadError, setLoadError]     = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [filterStatus, setFilterStatus]   = useState<string | null>(null);
  const [searchQuery, setSearchQuery]     = useState('');
  const [page, setPage]               = useState(1);
  const [updatingId, setUpdatingId]   = useState<string | null>(null);
  const acknowledgedRef               = useRef<Set<string>>(new Set());

  /* ── Load orders ── */
  const loadOrders = useCallback(async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const result = await getOrdersPaged({ status: filterStatus ?? undefined, page, pageSize: PAGE_SIZE });
      setOrdersPage(result);
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to load orders');
      setOrdersPage({ items: [], page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 0 });
    } finally {
      setIsLoading(false);
    }
  }, [filterStatus, page]);

  useEffect(() => { loadOrders(); }, [loadOrders]);
  useEffect(() => { setPage(1); }, [filterStatus, searchQuery]);

  /* ── Realtime subscription ── */
  useEffect(() => {
    const channel = supabase
      .channel('orders-live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, async (payload) => {
        const raw = payload.new as any;
        if (acknowledgedRef.current.has(raw.id)) return;

        // Fetch full order with items
        const { data } = await supabase
          .from('orders')
          .select('*, order_items(*)')
          .eq('id', raw.id)
          .single();

        const order: Order = data ? {
          id: data.id,
          orderNumber: data.order_number,
          orderType: data.order_type || 'delivery',
          status: data.status,
          subtotal: parseFloat(data.subtotal || data.total_amount || 0),
          tax: parseFloat(data.tax_amount || 0),
          discount: parseFloat(data.discount_amount || 0),
          total: parseFloat(data.total_amount || 0),
          createdAt: data.created_at,
          guestPhone: data.guest_phone || null,
          notes: data.notes || null,
          paymentMethod: data.payment_method || null,
          paymentStatus: data.payment_status || null,
          items: (data.order_items ?? []).map((i: any) => ({
            productName: i.product_name,
            quantity: i.quantity,
            unitPrice: i.unit_price,
            saleUnit: i.sale_unit,
          })),
        } : {
          id: raw.id,
          orderNumber: raw.order_number,
          orderType: raw.order_type || 'delivery',
          status: raw.status,
          subtotal: parseFloat(raw.subtotal || raw.total_amount || 0),
          tax: 0, discount: 0,
          total: parseFloat(raw.total_amount || 0),
          createdAt: raw.created_at,
          guestPhone: raw.guest_phone || null,
          notes: raw.notes || null,
          paymentMethod: raw.payment_method || null,
          items: [],
        };

        setNewOrders(prev => [order, ...prev]);
        playAlert();
        loadOrders();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [loadOrders]);

  /* ── Update browser tab title with new order count ── */
  useEffect(() => {
    document.title = newOrders.length > 0
      ? `(${newOrders.length}) New Order${newOrders.length > 1 ? 's' : ''} — Orders`
      : 'Orders';
    return () => { document.title = 'Orders'; };
  }, [newOrders.length]);

  /* ── Status update ── */
  const handleStatusUpdate = async (orderId: string, status: string) => {
    setUpdatingId(orderId);
    try {
      await updateOrderStatus(orderId, status);
      // Reflect change in selected order
      setSelectedOrder(prev => prev?.id === orderId ? { ...prev, status } : prev);
      // Reflect in new orders list
      setNewOrders(prev => prev.map(o => o.id === orderId ? { ...o, status } : o));
      await loadOrders();
    } catch (e) {
      console.error('Status update failed', e);
    } finally {
      setUpdatingId(null);
    }
  };

  const dismissNewOrder = (id: string) => {
    acknowledgedRef.current.add(id);
    setNewOrders(prev => prev.filter(o => o.id !== id));
  };

  /* ── Filtered history ── */
  const allItems = ordersPage?.items ?? [];
  const filteredOrders = allItems.filter(o =>
    !searchQuery ||
    o.orderNumber.toString().includes(searchQuery) ||
    o.items.some(i => i.productName.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (o.guestPhone || '').includes(searchQuery)
  );

  const statuses = ['pending', 'preparing', 'completed', 'cancelled'];

  /* ── Order detail modal ── */
  const OrderModal = ({ order }: { order: Order }) => {
    const t = fmt(order.createdAt);
    const busy = updatingId === order.id;
    return (
      <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={() => setSelectedOrder(null)}>
        <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-slate-700 max-h-[90vh] overflow-auto" onClick={e => e.stopPropagation()}>

          {/* Header */}
          <div className="p-4 border-b border-slate-800 flex items-center justify-between sticky top-0 bg-slate-900 z-10">
            <div>
              <h2 className="text-lg font-bold text-white">Order #{order.orderNumber}</h2>
              <p className="text-xs text-slate-400">{t.full}</p>
            </div>
            <button onClick={() => setSelectedOrder(null)} className="text-slate-500 hover:text-white text-xl">✕</button>
          </div>

          <div className="p-4 space-y-4">
            {/* Info grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-800 rounded-lg p-3">
                <p className="text-xs text-slate-500 mb-1">Type</p>
                <p className="text-white text-sm capitalize">{typeIcon(order.orderType)} {order.orderType?.replace('_', ' ')}</p>
              </div>
              <div className="bg-slate-800 rounded-lg p-3">
                <p className="text-xs text-slate-500 mb-1">Status</p>
                <span className={`px-2 py-0.5 rounded text-xs font-medium capitalize border ${statusColor(order.status)}`}>{order.status}</span>
              </div>
              {order.guestPhone && (
                <div className="bg-slate-800 rounded-lg p-3">
                  <p className="text-xs text-slate-500 mb-1">Phone</p>
                  <p className="text-white text-sm">{order.guestPhone}</p>
                </div>
              )}
              {order.paymentMethod && (
                <div className="bg-slate-800 rounded-lg p-3">
                  <p className="text-xs text-slate-500 mb-1">Payment</p>
                  <p className="text-white text-sm capitalize">{order.paymentMethod}</p>
                  {order.paymentStatus && <p className="text-xs text-emerald-400 capitalize">{order.paymentStatus}</p>}
                </div>
              )}
            </div>

            {/* Delivery address */}
            {order.notes && (
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3">
                <p className="text-xs text-amber-400 mb-1">Delivery Address</p>
                <p className="text-white text-sm">{order.notes}</p>
              </div>
            )}

            {/* Items */}
            <div>
              <p className="text-sm font-semibold text-slate-300 mb-2">Items ({order.items.length})</p>
              <div className="space-y-2">
                {order.items.length === 0 && <p className="text-slate-500 text-sm">Loading items...</p>}
                {order.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center bg-slate-800 rounded-lg px-3 py-2.5">
                    <div>
                      <p className="text-white text-sm">{item.productName}</p>
                      <p className="text-xs text-slate-500">× {item.quantity} @ ₹{item.unitPrice}</p>
                    </div>
                    <p className="text-indigo-400 font-semibold text-sm">₹{(item.unitPrice * item.quantity).toLocaleString('en-IN')}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals */}
            <div className="bg-slate-800 rounded-lg p-4 space-y-2 text-sm">
              <div className="flex justify-between text-slate-400">
                <span>Subtotal</span><span>₹{Number(order.subtotal).toLocaleString('en-IN')}</span>
              </div>
              {Number(order.tax) > 0 && (
                <div className="flex justify-between text-slate-400">
                  <span>Tax</span><span>₹{Number(order.tax).toLocaleString('en-IN')}</span>
                </div>
              )}
              {Number(order.discount) > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Discount</span><span>-₹{Number(order.discount).toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between text-white font-bold text-base pt-2 border-t border-slate-700">
                <span>Total</span><span>₹{Number(order.total).toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Status actions */}
            {order.status !== 'completed' && order.status !== 'cancelled' && (
              <div className="grid grid-cols-2 gap-2">
                {order.status === 'pending' && (
                  <button
                    onClick={() => handleStatusUpdate(order.id, 'preparing')}
                    disabled={busy}
                    className="py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg text-white text-sm font-semibold"
                  >
                    {busy ? '...' : 'Mark Preparing'}
                  </button>
                )}
                <button
                  onClick={() => handleStatusUpdate(order.id, 'completed')}
                  disabled={busy}
                  className="py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg text-white text-sm font-semibold col-span-1"
                >
                  {busy ? '...' : 'Mark Completed'}
                </button>
                <button
                  onClick={() => handleStatusUpdate(order.id, 'cancelled')}
                  disabled={busy}
                  className="py-2.5 bg-slate-700 hover:bg-red-900/50 disabled:opacity-50 rounded-lg text-slate-300 text-sm font-semibold"
                >
                  Cancel Order
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (isLoading && !ordersPage) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 min-h-screen bg-slate-950">

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-white">Orders</h1>
          <span className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-400/10 border border-emerald-400/20 px-2 py-1 rounded-full">
            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
            Live
          </span>
          {newOrders.length > 0 && (
            <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full animate-bounce">
              {newOrders.length} New
            </span>
          )}
        </div>
        <button
          onClick={loadOrders}
          className="px-3 py-1.5 bg-slate-800 rounded-lg text-white text-sm hover:bg-slate-700"
        >
          Refresh
        </button>
      </div>

      {/* ── NEW ORDERS SECTION ── */}
      {newOrders.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-amber-400 flex items-center gap-2">
              <span className="w-2 h-2 bg-amber-400 rounded-full animate-ping" />
              New Orders
            </h2>
            <button
              onClick={() => { acknowledgedRef.current = new Set(newOrders.map(o => o.id)); setNewOrders([]); }}
              className="text-xs text-slate-500 hover:text-slate-300"
            >
              Dismiss all
            </button>
          </div>
          <div className="space-y-3">
            {newOrders.map(order => {
              const t = fmt(order.createdAt);
              return (
                <div
                  key={order.id}
                  className="bg-amber-500/5 border border-amber-500/30 rounded-xl p-4 cursor-pointer hover:bg-amber-500/10 transition-colors"
                  onClick={() => setSelectedOrder(order)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-white">#{order.orderNumber}</span>
                        <span className={`px-2 py-0.5 rounded text-xs font-medium capitalize border ${statusColor(order.status)}`}>{order.status}</span>
                        <span className="text-slate-400 text-xs">{typeIcon(order.orderType)} {order.orderType?.replace('_', ' ')}</span>
                      </div>
                      {order.guestPhone && (
                        <p className="text-sm text-slate-300 mb-1">📞 {order.guestPhone}</p>
                      )}
                      {order.notes && (
                        <p className="text-xs text-amber-300 mb-1 truncate">📍 {order.notes}</p>
                      )}
                      <div className="text-xs text-slate-400">
                        {order.items.slice(0, 3).map(i => `${i.productName} ×${i.quantity}`).join(' · ')}
                        {order.items.length > 3 && ` +${order.items.length - 3} more`}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-emerald-400 text-lg">₹{Number(order.total).toLocaleString('en-IN')}</p>
                      <p className="text-xs text-slate-500">{t.time}</p>
                      <p className="text-xs text-slate-600">{t.ago}</p>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-3" onClick={e => e.stopPropagation()}>
                    {order.status === 'pending' && (
                      <button
                        onClick={() => handleStatusUpdate(order.id, 'preparing')}
                        disabled={updatingId === order.id}
                        className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg text-white text-xs font-semibold"
                      >
                        Preparing
                      </button>
                    )}
                    <button
                      onClick={() => handleStatusUpdate(order.id, 'completed')}
                      disabled={updatingId === order.id}
                      className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg text-white text-xs font-semibold"
                    >
                      Done
                    </button>
                    <button
                      onClick={() => dismissNewOrder(order.id)}
                      className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-slate-400 text-xs"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── HISTORY SECTION ── */}
      <div className="flex items-center gap-2 mb-4">
        <h2 className="text-base font-semibold text-slate-300">Order History</h2>
        <span className="text-xs text-slate-500">{ordersPage?.total ?? 0} total</span>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <input
          type="text"
          placeholder="Search by order #, item name, or phone..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white text-sm"
        />
        <div className="flex gap-1.5 flex-wrap">
          <button
            onClick={() => setFilterStatus(null)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${!filterStatus ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}
          >
            All
          </button>
          {statuses.map(s => (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize ${filterStatus === s ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {loadError && (
        <div className="mb-4 p-3 bg-rose-900/30 border border-rose-500/40 rounded-lg text-rose-400 text-sm">
          {loadError}
        </div>
      )}

      {/* Table */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-800 border-b border-slate-700">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Order</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase hidden sm:table-cell">Type</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Customer</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase hidden lg:table-cell">Items</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Status</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Amount</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-400 uppercase hidden md:table-cell">Date & Time</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filteredOrders.map(order => {
                const t = fmt(order.createdAt);
                return (
                  <tr
                    key={order.id}
                    onClick={() => setSelectedOrder(order)}
                    className="hover:bg-slate-800/60 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3">
                      <span className="font-semibold text-white">#{order.orderNumber}</span>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <span className="text-slate-300 text-sm">{typeIcon(order.orderType)} {order.orderType?.replace('_', ' ')}</span>
                    </td>
                    <td className="px-4 py-3">
                      {order.guestPhone
                        ? <span className="text-slate-300 text-sm">{order.guestPhone}</span>
                        : <span className="text-slate-600 text-sm">—</span>
                      }
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      <span className="text-slate-400 text-sm">
                        {order.items.slice(0, 2).map(i => i.productName).join(', ')}
                        {order.items.length > 2 && ` +${order.items.length - 2}`}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded text-xs font-medium capitalize border ${statusColor(order.status)}`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="font-semibold text-indigo-400">₹{Number(order.total).toLocaleString('en-IN')}</span>
                    </td>
                    <td className="px-4 py-3 text-right hidden md:table-cell">
                      <p className="text-slate-300 text-sm">{t.time}</p>
                      <p className="text-slate-500 text-xs">{t.date}</p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={e => { e.stopPropagation(); setSelectedOrder(order); }}
                        className="text-xs text-slate-500 hover:text-indigo-400"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredOrders.length === 0 && !isLoading && (
          <div className="py-16 text-center text-slate-500">No orders found</div>
        )}

        {isLoading && (
          <div className="py-8 text-center">
            <div className="inline-block animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-indigo-500" />
          </div>
        )}

        {ordersPage && (
          <div className="px-4">
            <Pagination
              page={ordersPage.page}
              totalPages={ordersPage.totalPages}
              total={ordersPage.total}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && <OrderModal order={selectedOrder} />}
    </div>
  );
}
