"use client";

import React, { useState } from 'react';
import { Star, ShoppingCart, Filter, Phone, Truck } from 'lucide-react';

// --- Mock Data ---
const suppliers = [
  { id: 1, name: "Fresh Farms Organic", category: "Vegetables", rating: 4.8, minOrder: 500, delivery: "Next Day", image: "🥬" },
  { id: 2, name: "Milky Way Dairy", category: "Dairy", rating: 4.5, minOrder: 1000, delivery: "Same Day", image: "🥛" },
  { id: 3, name: "Alpha Packaging", category: "Packaging", rating: 4.2, minOrder: 2000, delivery: "3 Days", image: "📦" },
  { id: 4, name: "Spice Route Traders", category: "Spices", rating: 4.9, minOrder: 500, delivery: "2 Days", image: "🌶️" },
  { id: 5, name: "Urban Bakeries", category: "Bakery", rating: 4.6, minOrder: 800, delivery: "Next Day", image: "🍞" },
  { id: 6, name: "Ocean Catch", category: "Meat/Fish", rating: 4.7, minOrder: 1500, delivery: "Same Day", image: "🐟" },
];

export default function SupplierHub() {
  const [activeCategory, setActiveCategory] = useState("All");

  const filtered = activeCategory === "All" 
    ? suppliers 
    : suppliers.filter(s => s.category === activeCategory);

  return (
    <div className="min-h-screen bg-slate-900 text-white p-8 font-sans">
      <div className="max-w-7xl mx-auto">
        
        {/* Header */}
        <div className="flex justify-between items-end mb-8">
          <div>
            <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-emerald-400 to-cyan-400">
              Supplier Hub
            </h1>
            <p className="text-slate-400 mt-1">Connect with 10,000+ verified suppliers. Compare prices & order samples.</p>
          </div>
          
          <div className="flex gap-2">
            <button className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 px-4 py-2 rounded-lg border border-slate-700 transition-colors">
              <Filter size={18} /> Filter
            </button>
            <button className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 px-4 py-2 rounded-lg font-semibold transition-colors">
              <ShoppingCart size={18} /> My Orders
            </button>
          </div>
        </div>

        {/* Categories */}
        <div className="flex gap-4 mb-8 overflow-x-auto pb-2">
          {['All', 'Vegetables', 'Dairy', 'Packaging', 'Spices', 'Bakery'].map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${
                activeCategory === cat 
                ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/25' 
                : 'bg-white/5 text-slate-400 hover:bg-white/10'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((supplier) => (
            <div key={supplier.id} className="group relative p-6 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl hover:bg-white/10 transition-all duration-300 hover:-translate-y-1 shadow-xl">
              
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center text-2xl border border-slate-700 group-hover:border-emerald-500/50 transition-colors">
                  {supplier.image}
                </div>
                <div className="flex items-center gap-1 bg-amber-500/10 text-amber-400 px-2 py-1 rounded text-xs font-bold border border-amber-500/20">
                  <Star size={12} fill="currentColor" /> {supplier.rating}
                </div>
              </div>

              <h3 className="text-xl font-bold text-slate-100 mb-1">{supplier.name}</h3>
              <p className="text-sm text-slate-400 mb-4">{supplier.category} • Mumbai</p>

              <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
                <div className="bg-slate-800/50 p-2 rounded border border-slate-700/50">
                  <p className="text-slate-500 text-xs">Min Order</p>
                  <p className="font-semibold text-slate-200">₹{supplier.minOrder}</p>
                </div>
                <div className="bg-slate-800/50 p-2 rounded border border-slate-700/50">
                  <p className="text-slate-500 text-xs">Delivery</p>
                  <p className="font-semibold text-emerald-400 flex items-center gap-1">
                     <Truck size={12} /> {supplier.delivery}
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                 <button className="flex-1 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm transition-colors">
                   Order Sample
                 </button>
                 <button className="p-2.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors">
                   <Phone size={18} />
                 </button>
              </div>

            </div>
          ))}
        </div>

      </div>
    </div>
  );
}
