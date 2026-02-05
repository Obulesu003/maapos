'use client';

import { useState, useMemo } from 'react';
import { Product } from '../../lib/api';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, ChevronDown, Plus, Leaf, Drumstick, Salad } from 'lucide-react';

interface MenuGridProps {
  products: Product[];
  categories: { id: string; name: string }[];
  onAddToCart: (product: Product) => void;
  getItemQuantity?: (productId: string) => number;
}

export default function MenuGrid({ products, categories, onAddToCart, getItemQuantity }: MenuGridProps) {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isExpanded, setIsExpanded] = useState(false); // Default collapsed on mobile
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'non-veg'>('all');

  // Use passed categories
  const activeCategories = useMemo(() => categories, [categories]);

  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchesCategory = !selectedCategory || p.categoryId === selectedCategory;
      const matchesSearch = !searchQuery ||
        p.name.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesDiet =
        dietFilter === 'all' ? true :
          dietFilter === 'veg' ? p.isVeg :
            !p.isVeg; // non-veg

      return matchesCategory && matchesSearch && matchesDiet && p.isAvailable;
    });
  }, [products, selectedCategory, searchQuery, dietFilter]);

  return (
    <div className="flex flex-col h-full bg-slate-950/30">
      {/* Search & Categories Container - Sticky */}
      <div className="sticky top-0 z-30 bg-slate-950/95 backdrop-blur-xl border-b border-white/5 pb-2 pt-2 px-3 shadow-2xl space-y-3">
        {/* Search & Filter Row */}
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <input
              type="text"
              placeholder="Search items..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-10 bg-slate-900/80 border border-white/10 rounded-xl pl-10 pr-10 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all text-sm font-medium shadow-sm"
            />
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white bg-white/10 hover:bg-white/20 rounded-full w-5 h-5 flex items-center justify-center text-xs transition-colors"
                title="Clear Search"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Diet Filter Segmented Control */}
          <div className="flex bg-slate-900/80 p-1 rounded-xl border border-white/10 h-10 shrink-0">
            <button
              onClick={() => setDietFilter('all')}
              className={`px-4 rounded-lg text-xs font-bold transition-all h-full flex items-center gap-2 ${dietFilter === 'all' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
            >
              All
            </button>
            <div className="w-px bg-white/5 mx-1 my-1"></div>
            <button
              onClick={() => setDietFilter('veg')}
              className={`px-4 rounded-lg text-xs font-bold transition-all h-full flex items-center gap-2 ${dietFilter === 'veg' ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/50 shadow-lg shadow-emerald-500/10' : 'text-slate-400 hover:text-emerald-400 hover:bg-white/5'}`}
            >
              <div className={`w-1.5 h-1.5 rounded-full ${dietFilter === 'veg' ? 'bg-emerald-500 ring-2 ring-emerald-500/30' : 'bg-emerald-500/50'}`}></div>
              Veg
            </button>
            <div className="w-px bg-white/5 mx-1 my-1"></div>
            <button
              onClick={() => setDietFilter('non-veg')}
              className={`px-4 rounded-lg text-xs font-bold transition-all h-full flex items-center gap-2 ${dietFilter === 'non-veg' ? 'bg-rose-600/20 text-rose-400 border border-rose-500/50 shadow-lg shadow-rose-500/10' : 'text-slate-400 hover:text-rose-400 hover:bg-white/5'}`}
            >
              <div className={`w-1.5 h-1.5 rounded-full ${dietFilter === 'non-veg' ? 'bg-rose-500 ring-2 ring-rose-500/30' : 'bg-rose-500/50'}`}></div>
              Non
            </button>
          </div>
        </div>

        {/* Categories Header */}
        <div className="flex items-center justify-between mb-2 px-1">
          <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Categories</h3>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-[10px] text-indigo-400 font-bold flex items-center gap-1 active:text-indigo-300"
          >
            {isExpanded ? (
              <>Show Less <ChevronDown className="w-3 h-3 rotate-180 transition-transform" /></>
            ) : (
              <>View All <ChevronDown className="w-3 h-3 transition-transform" /></>
            )}
          </button>
        </div>

        {/* Categories List - Horizontal scroll by default for mobile */}
        <motion.div
          layout
          className={`flex gap-2 transition-all ${isExpanded ? 'flex-wrap' : 'overflow-x-auto scrollbar-hide pb-1 -mx-3 px-3'}`}
        >
          <button
            onClick={() => setSelectedCategory(null)}
            className={`flex-none px-4 py-2 rounded-full text-xs font-bold transition-all border cursor-pointer active:scale-95 ${selectedCategory === null
              ? 'bg-indigo-500 text-white border-indigo-400 shadow-[0_0_12px_rgba(99,102,241,0.5)]'
              : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white'
              }`}
          >
            All
          </button>
          {activeCategories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`flex-none px-4 py-2 rounded-full text-xs font-bold transition-all border cursor-pointer active:scale-95 ${selectedCategory === cat.id
                ? 'bg-indigo-500 text-white border-indigo-400 shadow-[0_0_12px_rgba(99,102,241,0.5)]'
                : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white'
                }`}
            >
              {cat.name}
            </button>
          ))}
        </motion.div>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-2 scrollbar-thin scrollbar-thumb-white/10">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-3 pb-24">
          <AnimatePresence mode='popLayout'>
            {filteredProducts.map(product => (
              <ProductCard
                key={product.id}
                product={product}
                quantity={getItemQuantity ? getItemQuantity(product.id) : 0}
                onClick={() => onAddToCart(product)}
              />
            ))}
          </AnimatePresence>
        </div>

        {filteredProducts.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500 opacity-60">
            <Salad className="w-16 h-16 mb-4 grayscale opacity-30 stroke-1" />
            <p className="font-medium text-sm">No items found</p>
            <p className="text-xs">Try changing the filters</p>
          </div>
        )}
      </div>
    </div>
  );
}

interface ProductCardProps {
  product: Product;
  quantity: number;
  onClick: () => void;
}

function ProductCard({ product, quantity, onClick }: ProductCardProps) {
  const [imgError, setImgError] = useState(false);

  // Reset error state if product changes (though distinct keys should handle this, safety check)
  // actually key={product.id} handles it.

  return (
    <motion.button
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className={`relative flex flex-col items-stretch text-left rounded-2xl overflow-hidden border transition-all cursor-pointer ${quantity > 0
        ? 'bg-indigo-900/30 border-indigo-500/50 shadow-[0_0_20px_rgba(99,102,241,0.25)]'
        : 'bg-slate-800/60 border-slate-700/50 hover:bg-slate-700/60 hover:border-slate-600 hover:shadow-lg hover:shadow-black/20'
        }`}
    >
      {/* Image Container */}
      <div className="aspect-[4/3] bg-slate-900/50 relative overflow-hidden">
        {product.imageUrl && !imgError ? (
          <img
            src={`${product.imageUrl.startsWith('/uploads') ? (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:7071') : ''}${product.imageUrl}`}
            alt={product.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-4xl bg-gradient-to-br from-slate-800 to-slate-900 text-slate-600">
            {product.isVeg ? <Leaf className="w-8 h-8 text-emerald-500/50" /> : <Drumstick className="w-8 h-8 text-rose-500/50" />}
          </div>
        )}

        {/* Quantity Badge */}
        {quantity > 0 && (
          <div className="absolute top-2 right-2 bg-indigo-500 text-white text-[10px] font-bold h-6 w-6 flex items-center justify-center rounded-full shadow-lg border border-white/20 z-10">
            {quantity}
          </div>
        )}

        {/* Veg/Non-Veg Dot */}
        <div className={`absolute top-2 left-2 w-3 h-3 rounded-full border border-black/20 ${product.isVeg ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.8)]' : 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]'}`} />

        {/* Add Button Overlay - 44px for proper touch target */}
        <div className="absolute bottom-2 right-2 w-11 h-11 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30 active:scale-90 transition-transform hover:from-emerald-400 hover:to-emerald-500">
          <Plus className="w-6 h-6 stroke-[2.5]" />
        </div>
      </div>

      {/* Info */}
      <div className="p-2.5 flex flex-col justify-between flex-1 gap-1">
        <h3 className="font-bold text-white text-xs leading-snug line-clamp-2 text-balance">
          {product.name}
        </h3>

        <div className="flex items-center justify-between mt-auto">
          <span className="text-white font-bold text-sm bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-md">
            ₹{product.price}
          </span>
          <span className="text-[9px] text-slate-400 uppercase tracking-wider font-medium">
            {product.kitchenStation?.substring(0, 3)}
          </span>
        </div>
      </div>
    </motion.button>
  );
}
