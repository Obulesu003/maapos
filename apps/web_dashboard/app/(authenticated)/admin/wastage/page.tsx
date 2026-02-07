'use client';

import { useState, useEffect } from 'react';
import { logWastage, getWastageLog, getIngredients, WastageLog, Ingredient } from '../../../lib/api';

export default function WastagePage() {
  const [wastageLog, setWastageLog] = useState<WastageLog[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newEntry, setNewEntry] = useState({ ingredientId: '', quantity: '', reason: '' });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setIsLoading(true);
      setError(null);
      const [logData, ingData] = await Promise.all([
        getWastageLog(),
        getIngredients()
      ]);
      setWastageLog(logData);
      setIngredients(ingData);
    } catch (error: any) {
      console.error('Failed to load data:', error);
      setError(error.message || 'Failed to load wastage data');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleLogWastage() {
    if (!newEntry.ingredientId || !newEntry.quantity || !newEntry.reason) return;

    try {
      await logWastage({
        ingredientId: newEntry.ingredientId,
        quantity: parseFloat(newEntry.quantity),
        reason: newEntry.reason
      });

      const ingredient = ingredients.find(i => i.id === newEntry.ingredientId);
      setWastageLog([
        {
          id: crypto.randomUUID(),
          ingredientId: newEntry.ingredientId,
          ingredientName: ingredient?.name || '',
          quantity: parseFloat(newEntry.quantity),
          reason: newEntry.reason,
          createdAt: new Date().toISOString(),
          staffName: 'Current User'
        },
        ...wastageLog
      ]);

      setShowAddForm(false);
      setNewEntry({ ingredientId: '', quantity: '', reason: '' });
    } catch (error) {
      console.error('Failed to log wastage:', error);
    }
  }

  const totalWasteValue = wastageLog.reduce((sum, log) => {
    const ingredient = ingredients.find(i => i.id === log.ingredientId);
    return sum + (log.quantity * (ingredient?.costPerUnit || 0));
  }, 0);

  const reasons = ['Spoiled', 'Damaged', 'Expired', 'Preparation Error', 'Customer Return', 'Other'];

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
          <h1 className="text-3xl font-bold text-white">Wastage Log</h1>
          <p className="text-slate-400 mt-1">Track and record wastage</p>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="px-4 py-2 bg-red-600 rounded-lg text-white font-medium hover:bg-red-500"
        >
          + Log Wastage
        </button>
      </div>

      {/* Summary Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-slate-500 text-sm">Total Entries (Today)</p>
          <p className="text-2xl font-bold text-white">{wastageLog.length}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-slate-500 text-sm">Total Waste Value</p>
          <p className="text-2xl font-bold text-red-400">₹{totalWasteValue.toLocaleString()}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-slate-500 text-sm">Most Common Reason</p>
          <p className="text-2xl font-bold text-white">Spoiled</p>
        </div>
      </div>

      {/* Wastage Table */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        <table className="w-full">
          <thead className="bg-slate-800">
            <tr>
              <th className="text-left p-4 text-slate-400 font-medium">Date/Time</th>
              <th className="text-left p-4 text-slate-400 font-medium">Item</th>
              <th className="text-left p-4 text-slate-400 font-medium">Quantity</th>
              <th className="text-left p-4 text-slate-400 font-medium">Reason</th>
              <th className="text-left p-4 text-slate-400 font-medium">Value Lost</th>
              <th className="text-left p-4 text-slate-400 font-medium">Logged By</th>
            </tr>
          </thead>
          <tbody>
            {wastageLog.map(log => {
              const ingredient = ingredients.find(i => i.id === log.ingredientId);
              const value = log.quantity * (ingredient?.costPerUnit || 0);

              return (
                <tr key={log.id} className="border-t border-slate-800">
                  <td className="p-4 text-slate-400">
                    {new Date(log.createdAt).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </td>
                  <td className="p-4 text-white">{log.ingredientName}</td>
                  <td className="p-4 text-white">
                    {log.quantity} {ingredient?.unit || ''}
                  </td>
                  <td className="p-4">
                    <span className="px-2 py-1 bg-red-500/20 text-red-400 rounded text-sm">
                      {log.reason}
                    </span>
                  </td>
                  <td className="p-4 text-red-400 font-medium">₹{value.toFixed(0)}</td>
                  <td className="p-4 text-slate-400">{log.staffName}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {wastageLog.length === 0 && (
          <div className="p-8 text-center text-slate-500">
            No wastage logged yet
          </div>
        )}
      </div>

      {/* Add Wastage Dialog */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-slate-800">
            <div className="p-4 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white">Log Wastage</h2>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-sm text-slate-400 mb-1">Ingredient</label>
                <select
                  value={newEntry.ingredientId}
                  onChange={(e) => setNewEntry({ ...newEntry, ingredientId: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                >
                  <option value="">Select ingredient...</option>
                  {ingredients.map(ing => (
                    <option key={ing.id} value={ing.id}>{ing.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Quantity</label>
                <input
                  type="number"
                  value={newEntry.quantity}
                  onChange={(e) => setNewEntry({ ...newEntry, quantity: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                  placeholder="Enter quantity"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Reason</label>
                <select
                  value={newEntry.reason}
                  onChange={(e) => setNewEntry({ ...newEntry, reason: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                >
                  <option value="">Select reason...</option>
                  {reasons.map(r => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="p-4 border-t border-slate-800 flex gap-2">
              <button onClick={() => setShowAddForm(false)} className="flex-1 py-2 bg-slate-800 rounded-lg text-white">
                Cancel
              </button>
              <button
                onClick={handleLogWastage}
                disabled={!newEntry.ingredientId || !newEntry.quantity || !newEntry.reason}
                className="flex-1 py-2 bg-red-600 rounded-lg text-white disabled:opacity-50"
              >
                Log Wastage
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
