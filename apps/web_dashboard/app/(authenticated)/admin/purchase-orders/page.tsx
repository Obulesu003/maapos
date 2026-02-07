'use client';

import { useState, useEffect } from 'react';
import { getPurchaseOrders, createPurchaseOrder, getIngredients, PurchaseOrder, Ingredient } from '../../../lib/api';

export default function PurchaseOrdersPage() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [newPoSupplier, setNewPoSupplier] = useState('');
  const [newPoItems, setNewPoItems] = useState<{ ingredientId: string; quantity: number; unitCost: number }[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setIsLoading(true);
      setError(null);
      const [ordersData, ingData] = await Promise.all([
        getPurchaseOrders(),
        getIngredients()
      ]);
      setOrders(ordersData);
      setIngredients(ingData);
    } catch (error: any) {
      console.error('Failed to load data:', error);
      setError(error.message || 'Failed to load purchase orders');
    } finally {
      setIsLoading(false);
    }
  }

  function getStatusColor(status: string) {
    switch (status) {
      case 'draft': return 'bg-slate-500/20 text-slate-400';
      case 'ordered': return 'bg-blue-500/20 text-blue-400';
      case 'received': return 'bg-emerald-500/20 text-emerald-400';
      case 'cancelled': return 'bg-red-500/20 text-red-400';
      default: return 'bg-slate-500/20 text-slate-400';
    }
  }

  const filteredOrders = selectedStatus
    ? orders.filter(o => o.status === selectedStatus)
    : orders;

  const statuses = ['draft', 'ordered', 'received', 'cancelled'];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 max-w-md text-center">
          <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl">⚠️</span>
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Connection Failed</h2>
          <p className="text-slate-400 mb-6">{error}</p>
          <button
            onClick={loadData}
            className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-medium transition-all"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 min-h-screen bg-slate-950">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Purchase Orders</h1>
          <p className="text-slate-400 mt-1">{orders.length} orders</p>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="px-4 py-2 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500"
        >
          + Create PO
        </button>
      </div>

      {/* Status Filters */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setSelectedStatus(null)}
          className={`px-4 py-2 rounded-lg text-sm font-medium ${!selectedStatus ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'
            }`}
        >
          All
        </button>
        {statuses.map(status => (
          <button
            key={status}
            onClick={() => setSelectedStatus(status)}
            className={`px-4 py-2 rounded-lg text-sm font-medium capitalize ${selectedStatus === status ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'
              }`}
          >
            {status}
          </button>
        ))}
      </div>

      {/* Orders Table */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        <table className="w-full">
          <thead className="bg-slate-800">
            <tr>
              <th className="text-left p-4 text-slate-400 font-medium">PO #</th>
              <th className="text-left p-4 text-slate-400 font-medium">Supplier</th>
              <th className="text-left p-4 text-slate-400 font-medium">Items</th>
              <th className="text-left p-4 text-slate-400 font-medium">Total</th>
              <th className="text-left p-4 text-slate-400 font-medium">Status</th>
              <th className="text-left p-4 text-slate-400 font-medium">Date</th>
              <th className="text-left p-4 text-slate-400 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredOrders.map((order, idx) => (
              <tr key={order.id} className="border-t border-slate-800 hover:bg-slate-800/50">
                <td className="p-4 text-white font-medium">PO-{idx + 1001}</td>
                <td className="p-4 text-white">{order.supplierName}</td>
                <td className="p-4 text-slate-400">{order.items.length} items</td>
                <td className="p-4 text-emerald-400 font-medium">₹{order.totalAmount.toLocaleString()}</td>
                <td className="p-4">
                  <span className={`px-2 py-1 rounded text-xs font-medium capitalize ${getStatusColor(order.status)}`}>
                    {order.status}
                  </span>
                </td>
                <td className="p-4 text-slate-400">
                  {new Date(order.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  })}
                </td>
                <td className="p-4">
                  <div className="flex gap-2">
                    <button className="px-3 py-1 bg-slate-800 rounded text-white text-sm hover:bg-slate-700">
                      View
                    </button>
                    {order.status === 'ordered' && (
                      <button className="px-3 py-1 bg-emerald-600 rounded text-white text-sm hover:bg-emerald-500">
                        Receive
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredOrders.length === 0 && (
          <div className="p-8 text-center text-slate-500">
            No purchase orders found
          </div>
        )}
      </div>

      {/* Add PO Modal */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 rounded-2xl w-full max-w-2xl border border-slate-800 flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Create Purchase Order</h2>
              <button onClick={() => setShowAddForm(false)} className="text-slate-500 hover:text-white">✕</button>
            </div>

            <div className="p-4 space-y-4 flex-1 overflow-y-auto">
              <div>
                <label className="block text-sm text-slate-400 mb-1">Supplier Name</label>
                <input
                  type="text"
                  value={newPoSupplier}
                  onChange={(e) => setNewPoSupplier(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                  placeholder="e.g. Metro Wholesale"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm text-slate-400">Items</label>
                  <button
                    onClick={() => setNewPoItems([...newPoItems, { ingredientId: '', quantity: 1, unitCost: 0 }])}
                    className="text-indigo-400 text-sm hover:text-indigo-300"
                  >
                    + Add Item
                  </button>
                </div>

                <div className="space-y-2">
                  {newPoItems.map((item, idx) => (
                    <div key={idx} className="flex gap-2">
                      <select
                        value={item.ingredientId}
                        onChange={(e) => {
                          const newItems = [...newPoItems];
                          newItems[idx].ingredientId = e.target.value;
                          setNewPoItems(newItems);
                        }}
                        className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-2 py-2 text-white text-sm"
                      >
                        <option value="">Select Ingredient</option>
                        {ingredients.map(ing => (
                          <option key={ing.id} value={ing.id}>{ing.name} ({ing.unit})</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        value={item.quantity}
                        onChange={(e) => {
                          const newItems = [...newPoItems];
                          newItems[idx].quantity = parseFloat(e.target.value);
                          setNewPoItems(newItems);
                        }}
                        className="w-20 bg-slate-800 border border-slate-700 rounded-lg px-2 py-2 text-white text-sm"
                        placeholder="Qty"
                      />
                      <input
                        type="number"
                        value={item.unitCost}
                        onChange={(e) => {
                          const newItems = [...newPoItems];
                          newItems[idx].unitCost = parseFloat(e.target.value);
                          setNewPoItems(newItems);
                        }}
                        className="w-24 bg-slate-800 border border-slate-700 rounded-lg px-2 py-2 text-white text-sm"
                        placeholder="Cost"
                      />
                      <button
                        onClick={() => {
                          const newItems = newPoItems.filter((_, i) => i !== idx);
                          setNewPoItems(newItems);
                        }}
                        className="text-red-400 hover:text-red-300 px-2"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  {newPoItems.length === 0 && (
                    <div className="text-center py-4 bg-slate-800/50 rounded-lg border border-dashed border-slate-700">
                      <p className="text-slate-500 text-sm">No items added</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-slate-800/50">
                <span className="text-slate-400">Total Amount:</span>
                <span className="text-emerald-400 font-bold text-xl">
                  ₹{newPoItems.reduce((sum, item) => sum + (item.quantity * item.unitCost), 0).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="p-4 border-t border-slate-800 flex gap-2">
              <button
                onClick={() => setShowAddForm(false)}
                className="flex-1 py-2 bg-slate-800 rounded-lg text-white"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  try {
                    const userStr = localStorage.getItem('maa_user');
                    const user = userStr ? JSON.parse(userStr) : {};

                    await createPurchaseOrder({
                      supplierName: newPoSupplier,
                      totalAmount: newPoItems.reduce((sum, item) => sum + (item.quantity * item.unitCost), 0),
                      outletId: user.outletId || 'default',
                      items: newPoItems
                    });

                    loadData();
                    setShowAddForm(false);
                    setNewPoSupplier('');
                    setNewPoItems([]);
                  } catch (e) {
                    console.error(e);
                    alert('Failed to create order');
                  }
                }}
                disabled={!newPoSupplier || newPoItems.length === 0}
                className="flex-1 py-2 bg-indigo-600 rounded-lg text-white disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Create Order
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
