'use client';

import { useState, useMemo } from 'react';
import Image from 'next/image';
import { Product } from '../../../lib/api';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, ChevronDown, Plus, Leaf, Drumstick, Salad, Package, Coffee, CupSoda, Pizza, Sandwich } from 'lucide-react';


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
      <div className="sticky top-0 z-30 bg-slate-950/95 backdrop-blur-xl border-b border-white/5 pb-1 pt-1 px-2 shadow-sm space-y-2">
        {/* Search & Filter Row */}
        <div className="flex gap-2 h-8">
          {/* Search Input - Compact */}
          <div className="relative flex-1">
            <label htmlFor="pos-menu-search" className="sr-only">Search menu items</label>
            <input
              id="pos-menu-search"
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-8 bg-slate-900/80 border border-white/10 rounded-lg pl-8 pr-7 text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500/50 transition-all text-xs font-medium shadow-sm"
            />
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white bg-white/10 hover:bg-white/20 rounded-full w-4 h-4 flex items-center justify-center text-[10px] transition-colors"
                title="Clear Search"
                aria-label="Clear search"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            )}
          </div>

          {/* Diet Filter - Compact */}
          <div className="flex bg-slate-900/80 p-0.5 rounded-lg border border-white/10 h-8 shrink-0">
            <button
              onClick={() => setDietFilter('all')}
              className={`px-2.5 rounded text-[10px] font-bold transition-all h-full flex items-center justify-center ${dietFilter === 'all' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
              aria-label="Show all items"
              aria-pressed={dietFilter === 'all'}
            >
              All
            </button>
            <div className="w-px bg-white/5 mx-0.5 my-1" aria-hidden="true"></div>
            <button
              onClick={() => setDietFilter(dietFilter === 'veg' ? 'all' : 'veg')}
              className={`px-2.5 rounded text-[10px] font-bold transition-all h-full flex items-center justify-center ${dietFilter === 'veg' ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/50' : 'text-slate-400 hover:text-emerald-400 hover:bg-white/5'}`}
              title="Veg Only"
              aria-label="Filter vegetarian items"
              aria-pressed={dietFilter === 'veg'}
            >
              <div className={`w-1.5 h-1.5 rounded-full ${dietFilter === 'veg' ? 'bg-emerald-500' : 'bg-emerald-500/50'}`} aria-hidden="true"></div>
              <span className="sr-only">Veg</span>
            </button>
            <div className="w-px bg-white/5 mx-0.5 my-1" aria-hidden="true"></div>
            <button
              onClick={() => setDietFilter(dietFilter === 'non-veg' ? 'all' : 'non-veg')}
              className={`px-2.5 rounded text-[10px] font-bold transition-all h-full flex items-center justify-center ${dietFilter === 'non-veg' ? 'bg-rose-600/20 text-rose-400 border border-rose-500/50' : 'text-slate-400 hover:text-rose-400 hover:bg-white/5'}`}
              title="Non-Veg Only"
              aria-label="Filter non-vegetarian items"
              aria-pressed={dietFilter === 'non-veg'}
            >
              <div className={`w-1.5 h-1.5 rounded-full ${dietFilter === 'non-veg' ? 'bg-rose-500' : 'bg-rose-500/50'}`} aria-hidden="true"></div>
              <span className="sr-only">Non-Veg</span>
            </button>
          </div>
        </div>

        {/* Categories List - Compact */}
        <div className="relative">
          <div className="flex flex-wrap gap-1.5 px-0.5 pb-2">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer active:scale-95 ${selectedCategory === null
                ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white'
                }`}
            >
              All
            </button>
            {activeCategories.map(cat => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer active:scale-95 ${selectedCategory === cat.id
                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                  : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white'
                  }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Grid - Balanced Professional Density */}
      <div className="flex-1 overflow-y-auto p-3 scrollbar-thin scrollbar-thumb-white/10">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 pb-24">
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
            <Salad className="w-12 h-12 mb-3 grayscale opacity-30 stroke-1" />
            <p className="font-medium text-xs">No items found</p>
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
  const hasVariants = (product.packVariations && product.packVariations.length > 0) || (product.pricePerPiece && product.pricePerPiece > 0);

  // Helper to determine smart icon based on name/category
  const getSmartIcon = () => {
    const name = product.name.toLowerCase();

    if (name.includes('pack') || name.includes('cigarette') || name.includes('marlboro') || name.includes('gold') || name.includes('classic') || name.includes('esse')) return <div className="p-2 bg-purple-500/20 rounded-full"><Package className="w-5 h-5 text-purple-400" /></div>;
    if (name.includes('coffee') || name.includes('tea') || name.includes('chai')) return <div className="p-2 bg-amber-600/20 rounded-full"><Coffee className="w-5 h-5 text-amber-400" /></div>;
    if (name.includes('shake') || name.includes('mojito') || name.includes('drink')) return <div className="p-2 bg-blue-500/20 rounded-full"><CupSoda className="w-5 h-5 text-blue-400" /></div>;
    if (name.includes('pizza')) return <div className="p-2 bg-orange-500/20 rounded-full"><Pizza className="w-5 h-5 text-orange-400" /></div>;
    if (name.includes('burger')) return <div className="p-2 bg-rose-500/20 rounded-full"><Sandwich className="w-5 h-5 text-rose-400" /></div>;
    if (name.includes('sandwich')) return <div className="p-2 bg-green-500/20 rounded-full"><Sandwich className="w-5 h-5 text-green-400" /></div>;

    // Fallback: Veg/Non-Veg
    return product.isVeg
      ? <Leaf className="w-5 h-5 text-emerald-500/40" />
      : <Drumstick className="w-5 h-5 text-rose-500/40" />;
  };

  // Helper for background gradient
  const getGradient = () => {
    const name = product.name.toLowerCase();
    if (name.includes('cigarette') || name.includes('pack')) return 'from-slate-800 to-purple-900/30';
    if (name.includes('coffee') || name.includes('tea')) return 'from-slate-800 to-amber-900/30';
    if (product.isVeg) return 'from-slate-800 to-emerald-900/20';
    return 'from-slate-800 to-rose-900/20';
  };

  return (
    <motion.button
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={`relative flex flex-col text-left rounded-lg overflow-hidden border transition-all cursor-pointer h-full group ${quantity > 0
        ? 'bg-indigo-900/40 border-indigo-500/50 shadow-[0_0_10px_rgba(99,102,241,0.15)] ring-1 ring-indigo-500/30'
        : 'bg-slate-900/40 border-white/5 hover:bg-slate-800/60 hover:border-white/10'
        }`}
    >
      {/* Mobile-Optimized Product Card - COMPACT */}
      <div className="flex flex-col h-full w-full">

        {/* Image / Icon Area - Compact 16:9 aspect ratio */}
        <div className={`aspect-video w-full relative overflow-hidden bg-gradient-to-br ${getGradient()}`}>
          {product.imageUrl && !imgError && product.imageUrl !== 'null' ? (
            <Image
              src={`${product.imageUrl.startsWith('/uploads') ? (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:7071') : ''}${product.imageUrl}`}
              alt={product.name}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className="object-cover transition-transform duration-500 group-hover:scale-110"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center" aria-hidden="true">
              {getSmartIcon()}
            </div>
          )}

          {/* Type Indicator - Small dot */}
          <div className={`absolute top-1.5 left-1.5 w-2 h-2 rounded-full z-10 shadow-sm border border-black/10 ${product.isVeg ? 'bg-emerald-500 shadow-emerald-500/50' : 'bg-rose-500 shadow-rose-500/50'}`} aria-hidden="true">
            <span className="sr-only">{product.isVeg ? 'Vegetarian' : 'Non-vegetarian'}</span>
          </div>

          {/* Qty Badge */}
          {quantity > 0 && (
            <div className="absolute top-1.5 right-1.5 bg-indigo-600 text-white text-[9px] font-bold h-4 min-w-[16px] px-1 flex items-center justify-center rounded-full shadow-lg border border-white/10 z-10 animate-in zoom-in">
              {quantity}
            </div>
          )}

          {/* Overlay gradient */}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-60" />
        </div>

        {/* Content - Ultra Compact */}
        <div className="p-2 flex flex-col flex-1 gap-0.5">
          <h3 className="font-bold text-slate-200 text-xs leading-tight line-clamp-2 min-h-[2.4em] group-hover:text-white transition-colors">
            {product.name}
          </h3>

          <div className="flex items-center justify-between mt-auto w-full pt-1.5">
            <span className={`font-bold text-xs px-1 py-px rounded border ${hasVariants ? 'text-indigo-300 bg-indigo-500/20 border-indigo-500/30' : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'}`}>
              {hasVariants ? 'Option' : `₹${product.price}`}
            </span>

            {/* Add Button - Subtle until hover */}
            <div className={`h-5 rounded-md flex items-center justify-center transition-all px-1.5 gap-1 ${quantity > 0 ? 'bg-indigo-500 text-white shadow-indigo-500/30' : 'bg-white/5 text-slate-400 group-hover:bg-white/20 group-hover:text-white'}`}>
              {hasVariants ? <span className="text-[10px] font-bold">Select</span> : <Plus className="w-3 h-3" />}
            </div>
          </div>
        </div>
      </div>
    </motion.button>
  );
}
