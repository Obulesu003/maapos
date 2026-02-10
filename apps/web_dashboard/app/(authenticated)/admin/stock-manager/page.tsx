'use client';

import { useState, useEffect } from 'react';
import { getIngredients, updateStock, Ingredient } from '../../../lib/api';

export default function StockManagerPage() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showLowStock, setShowLowStock] = useState(false);
  const [adjustingItem, setAdjustingItem] = useState<Ingredient | null>(null);
  const [adjustmentValue, setAdjustmentValue] = useState('');
  const [adjustmentReason, setAdjustmentReason] = useState('');

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadIngredients();
  }, []);

  async function loadIngredients() {
    try {
      setIsLoading(true);
      setError(null);
      const data = await getIngredients();
      setIngredients(data);
    } catch (error: any) {
      console.error('Failed to load ingredients:', error);
      setError(error.message || 'Failed to load stock items');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleAdjustStock() {
    if (!adjustingItem || !adjustmentValue) return;

    try {
      await updateStock(adjustingItem.id, parseFloat(adjustmentValue), adjustmentReason);
      setIngredients(ingredients.map(ing =>
        ing.id === adjustingItem.id
          ? { ...ing, currentStock: ing.currentStock + parseFloat(adjustmentValue) }
          : ing
      ));
      setAdjustingItem(null);
      setAdjustmentValue('');
      setAdjustmentReason('');
    } catch (error) {
      console.error('Failed to adjust stock:', error);
    }
  }

  const filteredIngredients = ingredients.filter(ing => {
    const matchesSearch = !searchQuery ||
      ing.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesLowStock = !showLowStock || ing.currentStock <= ing.minStock;
    return matchesSearch && matchesLowStock;
  });

  const lowStockCount = ingredients.filter(ing => ing.currentStock <= ing.minStock).length;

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
            onClick={loadIngredients}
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
          <h1 className="text-3xl font-bold text-white">Stock Manager</h1>
          <p className="text-slate-400 mt-1">
            {ingredients.length} ingredients |
            <span className={lowStockCount > 0 ? 'text-red-400' : 'text-emerald-400'}>
              {' '}{lowStockCount} low stock
              <span className="sr-only">{lowStockCount > 0 ? ' - attention needed' : ' - all items healthy'}</span>
            </span>
          </p>
        </div>
      </div>

      {/* Low Stock Alert */}
      {lowStockCount > 0 && (
        <div className="mb-6 p-4 bg-red-500/20 border border-red-500/50 rounded-xl">
          <div className="flex items-center gap-3">
            <span className="text-2xl">⚠️</span>
            <div>
              <p className="font-medium text-red-400">Low Stock Alert</p>
              <p className="text-sm text-red-300">{lowStockCount} items are below minimum stock level</p>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-4 mb-6">
        <label htmlFor="stock-search" className="sr-only">Search ingredients</label>
        <input
          id="stock-search"
          type="text"
          placeholder="Search ingredients..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
        />
        <button
          onClick={() => setShowLowStock(!showLowStock)}
          className={`px-4 py-2 rounded-lg font-medium transition-all ${showLowStock
            ? 'bg-red-600 text-white'
            : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
            }`}
          aria-pressed={showLowStock}
          aria-label={showLowStock ? 'Show all stock items' : 'Show low stock items only'}
        >
          {showLowStock ? '✕ Show All' : '⚠️ Low Stock Only'}
        </button>
      </div>

      {/* Stock Table */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        <table className="w-full">
          <thead className="bg-slate-800">
            <tr>
              <th className="text-left p-4 text-slate-400 font-medium">Ingredient</th>
              <th className="text-left p-4 text-slate-400 font-medium">Current Stock</th>
              <th className="text-left p-4 text-slate-400 font-medium">Min Stock</th>
              <th className="text-left p-4 text-slate-400 font-medium">Status</th>
              <th className="text-left p-4 text-slate-400 font-medium">Cost/Unit</th>
              <th className="text-left p-4 text-slate-400 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredIngredients.map(ing => {
              const isLow = ing.currentStock <= ing.minStock;
              const stockPercent = (ing.currentStock / ing.minStock) * 100;

              return (
                <tr key={ing.id} className="border-t border-slate-800 hover:bg-slate-800/50">
                  <td className="p-4">
                    <p className="font-medium text-white">{ing.name}</p>
                  </td>
                  <td className="p-4">
                    <p className={`font-bold ${isLow ? 'text-red-400' : 'text-white'}`}>
                      {ing.currentStock} {ing.unit}
                    </p>
                  </td>
                  <td className="p-4 text-slate-400">
                    {ing.minStock} {ing.unit}
                  </td>
                  <td className="p-4">
                    <div className="w-24">
                      <div className="h-2 bg-slate-700 rounded-full overflow-hidden" role="progressbar" aria-valuenow={Math.round(Math.min(stockPercent, 100))} aria-valuemin={0} aria-valuemax={100} aria-label={`Stock level for ${ing.name}`}>
                        <div
                          className={`h-full rounded-full ${stockPercent > 100 ? 'bg-emerald-500' :
                            stockPercent > 50 ? 'bg-amber-500' :
                              'bg-red-500'
                            }`}
                          style={{ width: `${Math.min(stockPercent, 100)}%` }}
                        ></div>
                      </div>
                      <span className="sr-only">
                        {stockPercent > 100 ? 'Healthy stock' : stockPercent > 50 ? 'Moderate stock' : 'Low stock'}: {Math.round(stockPercent)}%
                      </span>
                    </div>
                  </td>
                  <td className="p-4 text-slate-400">
                    ₹{ing.costPerUnit}/{ing.unit}
                  </td>
                  <td className="p-4">
                    <button
                      onClick={() => setAdjustingItem(ing)}
                      className="px-3 py-1 bg-indigo-600 rounded text-white text-sm hover:bg-indigo-500"
                      aria-label={`Adjust stock for ${ing.name}`}
                    >
                      Adjust Stock
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Adjust Stock Modal */}
      {adjustingItem && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-label={`Adjust stock for ${adjustingItem.name}`}>
          <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-slate-800">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Adjust Stock: {adjustingItem.name}</h2>
              <button onClick={() => setAdjustingItem(null)} className="text-slate-500 hover:text-white" aria-label="Close dialog">✕</button>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <p className="text-slate-400 mb-2">
                  Current: <span className="text-white font-bold">{adjustingItem.currentStock} {adjustingItem.unit}</span>
                </p>
              </div>
              <div>
                <label htmlFor="stock-adjustment-value" className="block text-sm text-slate-400 mb-1">Adjustment (+ to add, - to remove)</label>
                <input
                  id="stock-adjustment-value"
                  type="number"
                  value={adjustmentValue}
                  onChange={(e) => setAdjustmentValue(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                  placeholder="e.g., 10 or -5"
                />
              </div>
              <div>
                <label htmlFor="stock-adjustment-reason" className="block text-sm text-slate-400 mb-1">Reason</label>
                <select
                  id="stock-adjustment-reason"
                  value={adjustmentReason}
                  onChange={(e) => setAdjustmentReason(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                >
                  <option value="">Select reason...</option>
                  <option value="purchase">New Purchase</option>
                  <option value="transfer">Transfer</option>
                  <option value="adjustment">Stock Count Adjustment</option>
                  <option value="wastage">Wastage</option>
                </select>
              </div>
            </div>
            <div className="p-4 border-t border-slate-800 flex gap-2">
              <button
                onClick={() => setAdjustingItem(null)}
                className="flex-1 py-2 bg-slate-800 rounded-lg text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleAdjustStock}
                disabled={!adjustmentValue}
                className="flex-1 py-2 bg-indigo-600 rounded-lg text-white disabled:opacity-50"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
