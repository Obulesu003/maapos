'use client';

import { useState, useEffect } from 'react';
import { 
  getStations, createStation, updateStation, deleteStation, 
  getCategories, updateCategoryStation, 
  type KitchenStation, type Category 
} from '../../../lib/api';
import { Plus, Edit2, Trash2, Save, X, ChefHat, ArrowRight } from 'lucide-react';

import { supabase } from '../../../lib/supabaseClient';
import { useToastActions } from '../../../../lib/toast-context';
import { useConfirm } from '../../../../lib/confirm-context';

export default function StationsPage() {
  const [stations, setStations] = useState<KitchenStation[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const toast = useToastActions();
  const { confirm } = useConfirm();

  // Form States
  const [isEditing, setIsEditing] = useState<string | null>(null); // Station ID or null
  const [isCreating, setIsCreating] = useState(false);
  const [formData, setFormData] = useState({ name: '', emoji: '', targetTatMinutes: 10 });

  useEffect(() => {
    loadData();

    // specific channel for stations and categories
    const channel = supabase
      .channel('kds-management-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kitchen_stations' }, () => {
        loadData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, () => {
        loadData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);



  async function loadData() {
    setLoading(true);
    try {
      const [sData, cData] = await Promise.all([getStations(), getCategories()]);
      setStations(sData);
      setCategories(cData);
    } catch (e) {
      console.error(e);
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  }

  // --- Station Actions ---

  async function handleCreate() {
    if (!formData.name) return;
    try {
      await createStation(formData);
      setIsCreating(false);
      setFormData({ name: '', emoji: '', targetTatMinutes: 10 });
      loadData();
      toast.success('Station created successfully');
    } catch (e) {
      console.error(e);
      toast.error('Failed to create station');
    }
  }

  async function handleUpdate(id: string) {
    if (!formData.name) return;
    try {
      await updateStation(id, formData);
      setIsEditing(null);
      setFormData({ name: '', emoji: '', targetTatMinutes: 10 });
      loadData();
      toast.success('Station updated successfully');
    } catch (e) {
      console.error(e);
      toast.error('Failed to update station');
    }
  }

  async function handleDelete(id: string) {
    const isConfirmed = await confirm({
      title: 'Delete Station?',
      message: 'Are you sure? This will unassign all items from this station.',
      confirmText: 'Delete',
      type: 'danger'
    });
    
    if (!isConfirmed) return;

    try {
      await deleteStation(id);
      loadData();
      toast.success('Station deleted successfully');
    } catch (e) {
      console.error(e);
      toast.error('Failed to delete station');
    }
  }

  function startEdit(s: KitchenStation) {
    setIsEditing(s.id);
    setIsCreating(false);
    setFormData({ name: s.name, emoji: s.emoji, targetTatMinutes: s.targetTatMinutes });
  }

  // --- Category Actions ---

  async function handleCategoryRouting(categoryId: string, stationId: string) {
    const sid = stationId === 'none' ? null : stationId;
    try {
      // Optimistic update
      setCategories(prev => prev.map(c => c.id === categoryId ? { ...c, kitchenStationId: sid || undefined } : c));
      await updateCategoryStation(categoryId, sid);
      toast.success('Route updated');
    } catch (e) {
      console.error(e);
      toast.error('Failed to update routing');
      loadData(); // Revert
    }
  }

  if (loading) return <div className="p-8 text-white">Loading...</div>;

  return (
    <div className="p-6 space-y-8 max-w-7xl mx-auto">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <ChefHat className="text-indigo-400" /> Kitchen Stations & Routing
          </h1>
          <p className="text-slate-400 mt-1">Manage kitchen displays and where menu categories are sent.</p>
        </div>
      </header>

      {/* --- Stations Manager --- */}
      <section className="bg-slate-900/50 p-6 rounded-xl border border-slate-800">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-semibold text-white">1. Kitchen Stations</h2>
          {!isCreating && !isEditing && (
            <button 
              onClick={() => { setIsCreating(true); setFormData({ name: '', emoji: '', targetTatMinutes: 10 }); }}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
            >
              <Plus size={18} /> Add Station
            </button>
          )}
        </div>

        <div className="space-y-4">
          {/* Create Form */}
          {isCreating && (
            <div className="bg-slate-800 p-4 rounded-lg border border-indigo-500/50 flex flex-wrap gap-4 items-end animate-in fade-in slide-in-from-top-2">
              <div className="flex-1 min-w-[200px]">
                <label className="text-xs text-slate-400 block mb-1">Name</label>
                <input 
                  value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                  placeholder="e.g. Grill, Fryer" autoFocus
                />
              </div>
              <div className="w-24">
                <label className="text-xs text-slate-400 block mb-1">Emoji</label>
                <input 
                  value={formData.emoji} onChange={e => setFormData({...formData, emoji: e.target.value})}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-white text-center focus:outline-none focus:border-indigo-500"
                  placeholder="🔥"
                />
              </div>
              <div className="w-24">
                <label className="text-xs text-slate-400 block mb-1">TAT (m)</label>
                <input 
                  type="number"
                  value={formData.targetTatMinutes} onChange={e => setFormData({...formData, targetTatMinutes: parseInt(e.target.value) || 0})}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-white text-center focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex gap-2">
                <button onClick={handleCreate} className="bg-green-600 hover:bg-green-700 text-white p-2 rounded"><Save size={18} /></button>
                <button onClick={() => setIsCreating(false)} className="bg-slate-700 hover:bg-slate-600 text-white p-2 rounded"><X size={18} /></button>
              </div>
            </div>
          )}

          {/* List */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {stations.map(station => (
              <div key={station.id} className={`p-4 rounded-lg border transition-all ${isEditing === station.id ? 'bg-slate-800 border-indigo-500' : 'bg-slate-800 border-slate-700 hover:border-slate-600'}`}>
                {isEditing === station.id ? (
                  <div className="flex flex-wrap gap-3 items-end">
                     <div className="flex-1">
                      <input 
                        value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-sm"
                      />
                    </div>
                    <div className="w-16">
                      <input 
                        value={formData.emoji} onChange={e => setFormData({...formData, emoji: e.target.value})}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-center text-sm"
                      />
                    </div>
                    <div className="w-16">
                      <input 
                        type="number"
                        value={formData.targetTatMinutes} onChange={e => setFormData({...formData, targetTatMinutes: parseInt(e.target.value)})}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-center text-sm"
                      />
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => handleUpdate(station.id)} className="bg-green-600 text-white p-1 rounded"><Save size={14} /></button>
                      <button onClick={() => setIsEditing(null)} className="bg-slate-600 text-white p-1 rounded"><X size={14} /></button>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{station.emoji || '🍳'}</span>
                      <div>
                        <h3 className="font-semibold text-white">{station.name}</h3>
                        <p className="text-xs text-slate-400">Target: {station.targetTatMinutes} mins</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => startEdit(station)} className="text-slate-400 hover:text-indigo-400"><Edit2 size={16} /></button>
                      <button onClick={() => handleDelete(station.id)} className="text-slate-400 hover:text-red-400"><Trash2 size={16} /></button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --- Category Routing --- */}
      <section className="bg-slate-900/50 p-6 rounded-xl border border-slate-800">
        <h2 className="text-xl font-semibold text-white mb-6">2. Default Routing by Category</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {categories.map(cat => (
            <div key={cat.id} className="bg-slate-800 p-4 rounded-lg border border-slate-700 flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xl">{cat.icon || '🍽️'}</span>
                <span className="font-medium text-white truncate">{cat.name}</span>
              </div>
              
              <div className="flex items-center gap-2 text-slate-500">
                <ArrowRight size={16} />
                <select
                  value={cat.kitchenStationId || 'none'}
                  onChange={(e) => handleCategoryRouting(cat.id, e.target.value)}
                  className="flex-1 bg-slate-900 text-white text-sm border border-slate-700 rounded px-2 py-1 focus:outline-none focus:border-indigo-500"
                >
                  <option value="none">No Station (Hidden)</option>
                  {stations.map(s => (
                    <option key={s.id} value={s.id}>{s.emoji} {s.name}</option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
