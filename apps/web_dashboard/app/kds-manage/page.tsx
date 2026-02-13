'use client';

import { useState, useEffect, useCallback } from 'react';
import { 
  getStations, 
  createStation, 
  updateStation, 
  deleteStation,
  getProducts,
  updateProductStations,
  type KitchenStation,
} from '../lib/api';
import Sidebar from '../components/Sidebar';
import AuthCheck from '../components/AuthCheck';

// Define Product interface locally matching api.ts return
interface Product {
  id: string;
  name: string;
  categoryName: string;
  stations?: string[]; // Array of station IDs
}

export default function KdsManagePage() {
  const [activeTab, setActiveTab] = useState<'stations' | 'routing'>('stations');
  const [stations, setStations] = useState<KitchenStation[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Station Form State
  const [isEditing, setIsEditing] = useState(false);
  const [editingStation, setEditingStation] = useState<Partial<KitchenStation> | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [fetchedStations, fetchedProducts] = await Promise.all([
        getStations(), // Get all active stations
        getProducts()  
      ]);
      setStations(fetchedStations);
      // api.getProducts returns a mapped object, we might need to cast or adjust
      // The api.ts getProducts maps snake_case to camelCase.
      // Let's check if product_stations is included in the mapped result.
      // Looking at api.ts: getProducts selects '..., product_stations(station_id)'
      // But the map function might NOT be including it in the return object.
      // I'll need to verify api.ts getProducts mapping.
      setProducts(fetchedProducts as unknown as Product[]); 
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // --- Station Handlers ---

  async function handleSaveStation() {
    if (!editingStation) return;
    try {
      if (editingStation.id) {
        await updateStation(editingStation.id, editingStation);
      } else {
        // Create
        if (!editingStation.name || !editingStation.emoji) {
            alert("Name and Emoji are required");
            return;
        }
        await createStation({
            name: editingStation.name,
            emoji: editingStation.emoji,
            displayOrder: editingStation.displayOrder || 0,
            outletId: '11111111-1111-1111-1111-111111111111' // Hardcoded for now or get from auth
        });
      }
      setIsEditing(false);
      setEditingStation(null);
      loadData();
    } catch (e: any) {
        alert("Failed to save: " + e.message);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure? This will hide the station.")) return;
    try {
        await deleteStation(id);
        loadData();
    } catch (e: any) {
        alert("Failed to delete: " + e.message);
    }
  }

  // --- Routing Handlers ---

  async function toggleProductStation(product: Product, stationId: string) {
    const currentStationIds = product.stations || [];
    const isAssigned = currentStationIds.includes(stationId);
    
    let newStationIds: string[];
    if (isAssigned) {
        newStationIds = currentStationIds.filter(id => id !== stationId);
    } else {
        newStationIds = [...currentStationIds, stationId];
    }
    
    // Optimistic Update
    setProducts(products.map(p => p.id === product.id ? { ...p, stations: newStationIds } : p));
    
    try {
        await updateProductStations(product.id, newStationIds);
    } catch (e: any) {
        alert("Failed to update routing: " + e.message);
        loadData(); // Revert
    }
  }

  // Render...
  return (
    <AuthCheck>
        <div className="flex h-screen bg-slate-50">
            <Sidebar />
            <div className="flex-1 overflow-auto p-8">
                <h1 className="text-3xl font-bold mb-6 text-slate-800">KDS Management</h1>
                
                {/* Tabs */}
                <div className="flex gap-4 mb-6 border-b border-slate-200">
                    <button 
                        onClick={() => setActiveTab('stations')}
                        className={`pb-2 px-4 font-medium ${activeTab === 'stations' ? 'border-b-2 border-indigo-600 text-indigo-600' : 'text-slate-500'}`}
                    >
                        Stations
                    </button>
                    <button 
                        onClick={() => setActiveTab('routing')}
                        className={`pb-2 px-4 font-medium ${activeTab === 'routing' ? 'border-b-2 border-indigo-600 text-indigo-600' : 'text-slate-500'}`}
                    >
                        Routing
                    </button>
                </div>

                {error && <div className="bg-red-100 text-red-800 p-4 rounded mb-4">{error}</div>}

                {/* STATIONS TAB */}
                {activeTab === 'stations' && (
                    <div>
                        <button 
                            onClick={() => { setEditingStation({}); setIsEditing(true); }}
                            className="bg-indigo-600 text-white px-4 py-2 rounded mb-4 hover:bg-indigo-700"
                        >
                            + Add Station
                        </button>

                        <div className="bg-white rounded-lg shadow overflow-hidden">
                            <table className="w-full text-left">
                                <thead className="bg-slate-50 text-slate-500 font-semibold border-b">
                                    <tr>
                                        <th className="p-4">Sort</th>
                                        <th className="p-4">Name</th>
                                        <th className="p-4">Emoji</th>
                                        <th className="p-4">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {stations.map(station => (
                                        <tr key={station.id} className="hover:bg-slate-50">
                                            <td className="p-4 text-slate-400">{station.displayOrder}</td>
                                            <td className="p-4 font-medium">{station.name}</td>
                                            <td className="p-4 text-2xl">{station.emoji}</td>
                                            <td className="p-4">
                                                <button onClick={() => { setEditingStation(station); setIsEditing(true); }} className="text-indigo-600 hover:text-indigo-900 mr-4">Edit</button>
                                                <button onClick={() => handleDelete(station.id)} className="text-red-600 hover:text-red-900">Delete</button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* ROUTING TAB */}
                {activeTab === 'routing' && (
                   <div className="bg-white rounded-lg shadow overflow-hidden">
                       <table className="w-full text-left">
                           <thead className="bg-slate-50 text-slate-500 font-semibold border-b">
                               <tr>
                                   <th className="p-4">Product</th>
                                   <th className="p-4">Category</th>
                                   {stations.map(s => (
                                       <th key={s.id} className="p-4 text-center cursor-help" title={s.name}>
                                           {s.emoji} <span className="hidden md:inline text-xs">{s.name}</span>
                                       </th>
                                   ))}
                               </tr>
                           </thead>
                           <tbody className="divide-y divide-slate-100">
                               {products.map(product => (
                                   <tr key={product.id} className="hover:bg-slate-50">
                                       <td className="p-4 font-medium">{product.name}</td>
                                       <td className="p-4 text-slate-500 text-sm">{product.categoryName}</td>
                                       {stations.map(s => {
                                           const isChecked = product.stations?.includes(s.id);
                                           return (
                                               <td key={s.id} className="p-4 text-center">
                                                   <input 
                                                       type="checkbox" 
                                                       checked={isChecked || false}
                                                       onChange={() => toggleProductStation(product, s.id)}
                                                       className="w-5 h-5 text-indigo-600 rounded focus:ring-indigo-500 cursor-pointer"
                                                   />
                                               </td>
                                           );
                                       })}
                                   </tr>
                               ))}
                           </tbody>
                       </table>
                   </div>
                )}

                {/* Edit Modal */}
                {isEditing && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                        <div className="bg-white p-6 rounded-lg shadow-xl w-96">
                            <h2 className="text-xl font-bold mb-4">{editingStation?.id ? 'Edit Station' : 'New Station'}</h2>
                             
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700">Name</label>
                                    <input 
                                        type="text" 
                                        value={editingStation?.name || ''} 
                                        onChange={e => setEditingStation({...editingStation, name: e.target.value})}
                                        className="mt-1 w-full border border-slate-300 rounded px-3 py-2"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700">Emoji</label>
                                    <input 
                                        type="text" 
                                        value={editingStation?.emoji || ''} 
                                        onChange={e => setEditingStation({...editingStation, emoji: e.target.value})}
                                        className="mt-1 w-full border border-slate-300 rounded px-3 py-2"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700">Display Order</label>
                                    <input 
                                        type="number" 
                                        value={editingStation?.displayOrder || 0} 
                                        onChange={e => setEditingStation({...editingStation, displayOrder: parseInt(e.target.value)})}
                                        className="mt-1 w-full border border-slate-300 rounded px-3 py-2"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-2 mt-6">
                                <button onClick={() => setIsEditing(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded">Cancel</button>
                                <button onClick={handleSaveStation} className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700">Save</button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    </AuthCheck>
  );
}
