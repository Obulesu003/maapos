"use client";

import React, { useState } from 'react';
import { Plus, Trash2, Save, Search } from 'lucide-react';

// --- Types ---
type IngredientRow = {
  id: string;
  name: string;
  qty: number;
  unit: string;
};

export default function RecipeBuilder() {
  const [selectedProduct, setSelectedProduct] = useState("Veg Burger");
  const [ingredients, setIngredients] = useState<IngredientRow[]>([
    { id: '1', name: 'Burger Bun', qty: 1, unit: 'pcs' },
    { id: '2', name: 'Veg Patty', qty: 1, unit: 'pcs' },
    { id: '3', name: 'Lettuce', qty: 20, unit: 'g' },
  ]);

  const addRow = () => {
    setIngredients([...ingredients, { id: Date.now().toString(), name: '', qty: 0, unit: 'g' }]);
  };

  const removeRow = (id: string) => {
    setIngredients(ingredients.filter(i => i.id !== id));
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white p-8 font-sans">
      <div className="max-w-4xl mx-auto">
        
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-purple-400">
              Recipe Builder
            </h1>
            <p className="text-slate-400 mt-1">Map ingredients to products for auto-deduction</p>
          </div>
          <button className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 px-6 py-3 rounded-lg font-semibold transition-all">
            <Save size={20} />
            Save Recipe
          </button>
        </div>

        {/* content grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          
          {/* Left: Product Selector (Glass Card) */}
          <div className="md:col-span-1 p-6 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl shadow-xl">
            <label className="block text-sm font-medium text-slate-300 mb-2">Select Product</label>
            <div className="relative mb-6">
              <Search className="absolute left-3 top-3 text-slate-500" size={18} />
              <input 
                type="text" 
                value={selectedProduct}
                onChange={(e) => setSelectedProduct(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2.5 pl-10 pr-4 focus:ring-2 focus:ring-indigo-500 outline-none text-white placeholder-slate-500"
                placeholder="Search..."
              />
            </div>

            <div className="space-y-2">
              {['Veg Burger', 'Cheese Pizza', 'Fries (L)'].map((prod) => (
                <div 
                  key={prod}
                  onClick={() => setSelectedProduct(prod)}
                  className={`p-3 rounded-lg cursor-pointer transition-colors ${selectedProduct === prod ? 'bg-indigo-500/20 border border-indigo-500/50' : 'hover:bg-white/5 border border-transparent'}`}
                >
                  <p className="font-medium">{prod}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Ingredient Map (Glass Card) */}
          <div className="md:col-span-2 p-6 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl shadow-xl">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-semibold">Ingredients for <span className="text-indigo-400">{selectedProduct}</span></h2>
              <button 
                onClick={addRow}
                className="flex items-center gap-1 text-sm text-emerald-400 hover:text-emerald-300 transition-colors"
              >
                <Plus size={16} /> Add Ingredient
              </button>
            </div>

            <div className="space-y-3">
              {ingredients.map((row) => (
                <div key={row.id} className="flex items-center gap-3">
                  <input 
                    type="text" 
                    placeholder="Ingredient Name"
                    defaultValue={row.name}
                    className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                  <input 
                    type="number" 
                    defaultValue={row.qty}
                    className="w-24 bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                  <select className="w-24 bg-slate-800 border border-slate-700 rounded-lg px-2 py-2 focus:ring-2 focus:ring-indigo-500 outline-none text-sm">
                    <option>pcs</option>
                    <option>g</option>
                    <option>ml</option>
                    <option>kg</option>
                  </select>
                  <button 
                    onClick={() => removeRow(row.id)}
                    className="p-2 text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
            </div>
            
            <div className="mt-8 p-4 bg-indigo-500/10 rounded-xl border border-indigo-500/20 flex gap-3">
               <div className="text-indigo-400 mt-1">ℹ️</div>
               <p className="text-sm text-slate-300">
                 When <b>1 {selectedProduct}</b> is sold, these ingredients will be automatically deducted from your inventory stock.
               </p>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
