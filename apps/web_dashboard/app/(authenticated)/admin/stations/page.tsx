'use client';

import { useState, useEffect } from 'react';
import {
  getStations,
  createStation,
  updateStation,
  deleteStation,
  KitchenStation,
  getProducts,
  getStationProducts,
  updateStationProducts,
} from '../../../lib/api';
import { useConfirm } from '../../../lib/confirm-context';

export default function StationsPage() {
  const [stations, setStations] = useState<KitchenStation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editingStation, setEditingStation] = useState<KitchenStation | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmoji, setFormEmoji] = useState('');
  const [formTat, setFormTat] = useState('10');
  const [isSaving, setIsSaving] = useState(false);

  // Product assignment state
  const [showProductModal, setShowProductModal] = useState(false);
  const [assigningStation, setAssigningStation] = useState<KitchenStation | null>(null);
  const [allProducts, setAllProducts] = useState<any[]>([]);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);

  const { confirm } = useConfirm();

  useEffect(() => {
    loadStations();
    loadProducts();
  }, []);

  async function loadProducts() {
    try {
      const data = await getProducts();
      setAllProducts(data);
    } catch (err: any) {
      console.error('Failed to load products:', err);
    }
  }

  async function loadStations() {
    try {
      setIsLoading(true);
      setError(null);
      const data = await getStations();
      setStations(data);
    } catch (err: any) {
      console.error('Failed to load stations:', err);
      setError(err.message || 'Failed to load stations');
    } finally {
      setIsLoading(false);
    }
  }

  function openCreateForm() {
    setEditingStation(null);
    setFormName('');
    setFormEmoji('');
    setFormTat('10');
    setShowForm(true);
  }

  function openEditForm(station: KitchenStation) {
    setEditingStation(station);
    setFormName(station.name);
    setFormEmoji(station.emoji);
    setFormTat(String(station.targetTatMinutes));
    setShowForm(true);
  }

  async function handleSave() {
    if (!formName.trim()) return;
    setIsSaving(true);
    try {
      if (editingStation) {
        const updated = await updateStation(editingStation.id, {
          name: formName.trim(),
          emoji: formEmoji.trim(),
          targetTatMinutes: parseInt(formTat) || 10,
        });
        setStations(stations.map(s => (s.id === updated.id ? updated : s)));
      } else {
        const created = await createStation({
          name: formName.trim(),
          emoji: formEmoji.trim(),
          targetTatMinutes: parseInt(formTat) || 10,
        });
        setStations([...stations, created]);
      }
      setShowForm(false);
    } catch (err: any) {
      console.error('Failed to save station:', err);
      alert(err.message || 'Failed to save station');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleActive(station: KitchenStation) {
    const activeCount = stations.filter(s => s.isActive).length;

    // Prevent deactivating the last active station
    if (station.isActive && activeCount <= 1) {
      alert('Cannot deactivate the last active station. At least one station must remain active.');
      return;
    }

    if (station.isActive) {
      const confirmed = await confirm({
        title: 'Deactivate Station',
        message: `Are you sure you want to deactivate "${station.emoji} ${station.name}"? Orders currently assigned to this station may be affected.`,
        confirmText: 'Deactivate',
        type: 'danger',
      });
      if (!confirmed) return;
    }

    try {
      const updated = await updateStation(station.id, { isActive: !station.isActive });
      setStations(stations.map(s => (s.id === updated.id ? updated : s)));
    } catch (err: any) {
      console.error('Failed to toggle station:', err);
      alert(err.message || 'Failed to update station');
    }
  }

  async function openProductAssignment(station: KitchenStation) {
    setAssigningStation(station);
    setIsLoadingProducts(true);
    setShowProductModal(true);
    try {
      const assigned = await getStationProducts(station.id);
      setSelectedProductIds(assigned.map((p: any) => p.id));
    } catch (err: any) {
      console.error('Failed to load station products:', err);
      setSelectedProductIds([]);
    } finally {
      setIsLoadingProducts(false);
    }
  }

  async function handleSaveProductAssignment() {
    if (!assigningStation) return;
    setIsLoadingProducts(true);
    try {
      await updateStationProducts(assigningStation.id, selectedProductIds);
      setShowProductModal(false);
      alert(`Successfully assigned ${selectedProductIds.length} products to ${assigningStation.name}`);
    } catch (err: any) {
      console.error('Failed to save product assignment:', err);
      alert(err.message || 'Failed to save product assignment');
    } finally {
      setIsLoadingProducts(false);
    }
  }

  function toggleProductSelection(productId: string) {
    setSelectedProductIds(prev =>
      prev.includes(productId)
        ? prev.filter(id => id !== productId)
        : [...prev, productId]
    );
  }

  async function handleDelete(station: KitchenStation) {
    const activeCount = stations.filter(s => s.isActive).length;
    if (station.isActive && activeCount <= 1) {
      alert('Cannot delete the last active station.');
      return;
    }

    const confirmed = await confirm({
      title: 'Delete Station',
      message: `Permanently delete "${station.emoji} ${station.name}"? This cannot be undone.`,
      confirmText: 'Delete',
      type: 'danger',
    });
    if (!confirmed) return;

    try {
      await deleteStation(station.id);
      setStations(stations.filter(s => s.id !== station.id));
    } catch (err: any) {
      console.error('Failed to delete station:', err);
      alert(err.message || 'Failed to delete station');
    }
  }

  async function handleMoveUp(index: number) {
    if (index <= 0) return;
    const updated = [...stations];
    const above = updated[index - 1];
    const current = updated[index];

    try {
      await updateStation(above.id, { displayOrder: current.displayOrder });
      await updateStation(current.id, { displayOrder: above.displayOrder });
      updated[index - 1] = { ...current, displayOrder: above.displayOrder };
      updated[index] = { ...above, displayOrder: current.displayOrder };
      setStations(updated);
    } catch (err: any) {
      console.error('Failed to reorder:', err);
    }
  }

  async function handleMoveDown(index: number) {
    if (index >= stations.length - 1) return;
    const updated = [...stations];
    const below = updated[index + 1];
    const current = updated[index];

    try {
      await updateStation(below.id, { displayOrder: current.displayOrder });
      await updateStation(current.id, { displayOrder: below.displayOrder });
      updated[index + 1] = { ...current, displayOrder: below.displayOrder };
      updated[index] = { ...below, displayOrder: current.displayOrder };
      setStations(updated);
    } catch (err: any) {
      console.error('Failed to reorder:', err);
    }
  }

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
            <span className="text-2xl">!</span>
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Connection Failed</h2>
          <p className="text-slate-400 mb-6">{error}</p>
          <button
            onClick={loadStations}
            className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-medium transition-all"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const activeCount = stations.filter(s => s.isActive).length;

  return (
    <div className="p-6 min-h-screen bg-slate-950">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Kitchen Stations</h1>
          <p className="text-slate-400 mt-1">
            {stations.length} stations | <span className="text-emerald-400">{activeCount} active</span>
          </p>
        </div>
        <button
          onClick={openCreateForm}
          className="px-4 py-2 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500 shadow-lg shadow-indigo-600/20 transition-all flex items-center gap-2"
        >
          <span className="text-xl">+</span> Add Station
        </button>
      </div>

      {/* Station List */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        <table className="w-full">
          <thead className="bg-slate-800 border-b border-slate-700">
            <tr>
              <th className="text-left p-4 text-slate-400 font-medium w-12">Order</th>
              <th className="text-left p-4 text-slate-400 font-medium">Station</th>
              <th className="text-left p-4 text-slate-400 font-medium">Target TAT</th>
              <th className="text-left p-4 text-slate-400 font-medium">Status</th>
              <th className="text-left p-4 text-slate-400 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {stations.map((station, index) => (
              <tr key={station.id} className="hover:bg-slate-800/50 transition-colors">
                <td className="p-4">
                  <div className="flex flex-col gap-1">
                    <button
                      onClick={() => handleMoveUp(index)}
                      disabled={index === 0}
                      className="p-1 text-slate-500 hover:text-white disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                      aria-label={`Move ${station.name} up`}
                    >
                      ^
                    </button>
                    <button
                      onClick={() => handleMoveDown(index)}
                      disabled={index === stations.length - 1}
                      className="p-1 text-slate-500 hover:text-white disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                      aria-label={`Move ${station.name} down`}
                    >
                      v
                    </button>
                  </div>
                </td>
                <td className="p-4">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{station.emoji || '--'}</span>
                    <div>
                      <p className="font-medium text-white text-lg">{station.name}</p>
                      <p className="text-xs text-slate-500">Display order: {station.displayOrder}</p>
                    </div>
                  </div>
                </td>
                <td className="p-4">
                  <span className="px-3 py-1 bg-slate-800 rounded-full text-sm text-slate-300 border border-slate-700">
                    {station.targetTatMinutes} min
                  </span>
                </td>
                <td className="p-4">
                  <button
                    onClick={() => handleToggleActive(station)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-all active:scale-95 ${
                      station.isActive
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20'
                        : 'bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20'
                    }`}
                  >
                    {station.isActive ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td className="p-4">
                  <div className="flex gap-2">
                    <button
                      onClick={() => openProductAssignment(station)}
                      className="px-3 py-2 bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-400 rounded-lg transition-colors text-sm font-medium border border-emerald-600/20"
                      title="Assign Products"
                      aria-label={`Assign products to ${station.name}`}
                    >
                      📦 Products
                    </button>
                    <button
                      onClick={() => openEditForm(station)}
                      className="p-2 bg-slate-800 hover:bg-indigo-600/20 hover:text-indigo-400 rounded-lg text-slate-400 transition-colors"
                      title="Edit"
                      aria-label={`Edit ${station.name}`}
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(station)}
                      className="p-2 bg-slate-800 hover:bg-red-600/20 hover:text-red-400 rounded-lg text-slate-400 transition-colors"
                      title="Delete"
                      aria-label={`Delete ${station.name}`}
                    >
                      Del
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {stations.length === 0 && (
          <div className="p-16 text-center">
            <div className="w-20 h-20 bg-slate-800/50 rounded-full flex items-center justify-center mx-auto mb-4 text-4xl">
              --
            </div>
            <h3 className="text-xl font-bold text-white mb-2">No Stations</h3>
            <p className="text-slate-400">Create your first kitchen station to get started.</p>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-label={editingStation ? `Edit ${editingStation.name}` : 'Create station'}>
          <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-slate-800">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {editingStation ? 'Edit Station' : 'Create Station'}
              </h2>
              <button
                onClick={() => setShowForm(false)}
                className="text-slate-500 hover:text-white"
                aria-label="Close dialog"
              >
                X
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label htmlFor="station-name" className="block text-sm text-slate-400 mb-1">
                  Station Name
                </label>
                <input
                  id="station-name"
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                  placeholder="e.g. Hot Kitchen"
                />
              </div>
              <div>
                <label htmlFor="station-emoji" className="block text-sm text-slate-400 mb-1">
                  Emoji
                </label>
                <input
                  id="station-emoji"
                  type="text"
                  value={formEmoji}
                  onChange={(e) => setFormEmoji(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                  placeholder="e.g. fire emoji"
                  maxLength={10}
                />
              </div>
              <div>
                <label htmlFor="station-tat" className="block text-sm text-slate-400 mb-1">
                  Target TAT (minutes)
                </label>
                <input
                  id="station-tat"
                  type="number"
                  min="1"
                  value={formTat}
                  onChange={(e) => setFormTat(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                  placeholder="10"
                />
              </div>
            </div>
            <div className="p-4 border-t border-slate-800 flex gap-2">
              <button
                onClick={() => setShowForm(false)}
                className="flex-1 py-2 bg-slate-800 rounded-lg text-white hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={!formName.trim() || isSaving}
                className="flex-1 py-2 bg-indigo-600 rounded-lg text-white disabled:opacity-50 hover:bg-indigo-500 transition-colors"
              >
                {isSaving ? 'Saving...' : editingStation ? 'Update' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Assignment Modal */}
      {showProductModal && assigningStation && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-label={`Assign products to ${assigningStation.name}`}>
          <div className="bg-slate-900 rounded-2xl w-full max-w-2xl border border-slate-800 max-h-[80vh] flex flex-col">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Assign Products to {assigningStation.emoji} {assigningStation.name}
                </h2>
                <p className="text-sm text-slate-400 mt-1">
                  {selectedProductIds.length} of {allProducts.length} products selected
                </p>
              </div>
              <button
                onClick={() => setShowProductModal(false)}
                className="text-slate-500 hover:text-white"
                aria-label="Close dialog"
              >
                X
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto">
              {isLoadingProducts ? (
                <div className="text-center py-8 text-slate-400">Loading products...</div>
              ) : (
                <div className="space-y-2">
                  {allProducts.length === 0 ? (
                    <div className="text-center py-8 text-slate-400">No products available</div>
                  ) : (
                    allProducts.map((product) => (
                      <label
                        key={product.id}
                        className="flex items-center gap-3 p-3 bg-slate-800/50 rounded-lg hover:bg-slate-800 cursor-pointer transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={selectedProductIds.includes(product.id)}
                          onChange={() => toggleProductSelection(product.id)}
                          className="w-5 h-5 rounded border-slate-600 text-emerald-500 focus:ring-2 focus:ring-emerald-500 focus:ring-offset-0 focus:ring-offset-slate-900"
                        />
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-white">{product.name}</span>
                            {product.isVeg && (
                              <span className="px-1.5 py-0.5 bg-green-500/10 text-green-400 text-xs rounded border border-green-500/20">
                                VEG
                              </span>
                            )}
                          </div>
                          <div className="text-sm text-slate-400">
                            {product.categoryName} • ₹{product.price}
                          </div>
                        </div>
                      </label>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-800 flex gap-2">
              <button
                onClick={() => setShowProductModal(false)}
                className="flex-1 py-2 bg-slate-800 rounded-lg text-white hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveProductAssignment}
                disabled={isLoadingProducts}
                className="flex-1 py-2 bg-emerald-600 rounded-lg text-white disabled:opacity-50 hover:bg-emerald-500 transition-colors font-medium"
              >
                {isLoadingProducts ? 'Saving...' : `Assign ${selectedProductIds.length} Products`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
