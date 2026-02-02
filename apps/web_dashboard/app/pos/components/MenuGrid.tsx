'use client';

import { useState, useMemo } from 'react';
import { Product } from '../../lib/api';
import { motion, AnimatePresence } from 'framer-motion';

interface MenuGridProps {
  products: Product[];
  categories: { id: string; name: string }[];
  onAddToCart: (product: Product) => void;
  getItemQuantity?: (productId: string) => number;
}

export default function MenuGrid({ products, categories, onAddToCart, getItemQuantity }: MenuGridProps) {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);

  // Use passed categories
  const activeCategories = useMemo(() => categories, [categories]);

  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchesCategory = !selectedCategory || p.categoryId === selectedCategory;
      const matchesSearch = !searchQuery ||
        p.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch && p.isAvailable;
    });
  }, [products, selectedCategory, searchQuery]);

  return (
    <div className="flex flex-col h-full bg-slate-950/30">
      {/* Search & Categories Container - Sticky */}
      <div className="sticky top-0 z-30 bg-slate-950/95 backdrop-blur-xl border-b border-white/5 pb-2 pt-2 px-2 shadow-2xl">
        {/* Search Bar */}
        <div className="relative mb-3">
          <input
            type="text"
            placeholder="Search food..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-xl px-10 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all text-sm"
          />
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-lg">🔎</span>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 bg-white/10 rounded-full w-5 h-5 flex items-center justify-center text-xs"
            >
              ✕
            </button>
          )}
        </div>

        {/* Categories Header */}
        <div className="flex items-center justify-between mb-2 px-1">
          <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Categories</h3>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-[10px] text-indigo-400 font-bold flex items-center gap-1 active:text-indigo-300"
          >
            {isExpanded ? (
              <>Show Less <span className="rotate-180 transition-transform">▼</span></>
            ) : (
              <>View All <span className="transition-transform">▼</span></>
            )}
          </button>
        </div>

        {/* Categories List */}
        <motion.div
          layout
          className={`flex gap-2 transition-all ${isExpanded ? 'flex-wrap' : 'overflow-x-auto scrollbar-hide pb-1'}`}
        >
          <button
            onClick={() => { setSelectedCategory(null); setIsExpanded(false); }}
            className={`flex-none px-4 py-1.5 rounded-full text-xs font-bold transition-all border ${selectedCategory === null
              ? 'bg-indigo-500 text-white border-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.4)]'
              : 'bg-white/5 text-slate-400 border-white/5'
              }`}
          >
            All
          </button>
          {activeCategories.map(cat => (
            <button
              key={cat.id}
              onClick={() => { setSelectedCategory(cat.id); setIsExpanded(false); }}
              className={`flex-none px-4 py-1.5 rounded-full text-xs font-bold transition-all border ${selectedCategory === cat.id
                ? 'bg-indigo-500 text-white border-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.4)]'
                : 'bg-white/5 text-slate-400 border-white/5'
                }`}
            >
              {cat.name}
            </button>
          ))}
        </motion.div>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-2 scrollbar-thin scrollbar-thumb-white/10">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2 sm:gap-3 pb-24">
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
            <span className="text-5xl mb-4 grayscale opacity-50">🍽️</span>
            <p className="font-medium text-sm">No items found</p>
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
      className={`relative flex flex-col items-stretch text-left rounded-2xl overflow-hidden border transition-all ${quantity > 0
        ? 'bg-indigo-900/20 border-indigo-500/50 shadow-[0_0_15px_rgba(99,102,241,0.15)]'
        : 'bg-white/5 border-white/5 hover:bg-white/10 hover:border-white/10'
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
          <div className="w-full h-full flex items-center justify-center text-4xl bg-gradient-to-br from-slate-800 to-slate-900">
            {product.isVeg ? '🥬' : '🍖'}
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

        {/* Add Button Overlay */}
        <div className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-white text-indigo-600 flex items-center justify-center shadow-lg font-bold text-lg active:scale-90 transition-transform">
          +
        </div>
      </div>

      {/* Info */}
      <div className="p-2.5 flex flex-col justify-between flex-1 gap-1">
        <h3 className="font-bold text-white text-xs leading-snug line-clamp-2 text-balance">
          {product.name}
        </h3>

        <div className="flex items-center justify-between mt-auto">
          <span className="text-white font-bold text-xs bg-white/10 px-1.5 py-0.5 rounded">
            ₹{product.price}
          </span>
          <span className="text-[9px] text-slate-500 uppercase tracking-wider">
            {product.kitchenStation?.substring(0, 3)}
          </span>
        </div>
      </div>
    </motion.button>
  );
}
