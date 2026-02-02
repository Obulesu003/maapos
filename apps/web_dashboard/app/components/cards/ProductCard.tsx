import React from 'react';
import { GlassCard } from '../ui/GlassCard';
import { StatusBadge } from '../ui/StatusBadge';

import { Product } from '../../lib/api';

interface ProductCardProps {
    product: Product;
    categoryName: string;
    onToggle: () => void;
    onEdit: () => void;
    selected: boolean;
    onSelect: () => void;
}

export function ProductCard({ product, categoryName, onToggle, onEdit, selected, onSelect }: ProductCardProps) {
    return (
        <GlassCard className="!p-0 overflow-hidden group hover:border-indigo-500/50 transition-colors duration-300">
            {/* Header / Image Placeholder */}
            {product.imageUrl ? (
                <div className="h-32 bg-slate-800/50 flex items-center justify-center relative">
                    <img
                        src={product.imageUrl?.startsWith('http') ? product.imageUrl : `http://localhost:7071${product.imageUrl}`}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.nextElementSibling?.classList.remove('hidden'); }}
                    />
                    <div className="hidden absolute inset-0 flex items-center justify-center">
                        <span className="text-4xl group-hover:scale-110 transition-transform duration-300">🍽️</span>
                    </div>

                    {/* Overlay Actions */}
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 backdrop-blur-sm">
                        <button onClick={onEdit} className="px-3 py-1 bg-indigo-600 text-white text-sm rounded-lg font-medium hover:bg-indigo-700">
                            Edit
                        </button>
                        <button onClick={onToggle} className="px-3 py-1 bg-white/10 text-white text-sm rounded-lg font-medium hover:bg-white/20 backdrop-blur">
                            {product.isAvailable ? 'Disable' : 'Enable'}
                        </button>
                    </div>
                </div>
            ) : (
                <div className="h-32 bg-slate-800/50 flex items-center justify-center relative">
                    <span className="text-4xl group-hover:scale-110 transition-transform duration-300">🍽️</span>

                    {/* Overlay Actions */}
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 backdrop-blur-sm">
                        <button onClick={onEdit} className="px-3 py-1 bg-indigo-600 text-white text-sm rounded-lg font-medium hover:bg-indigo-700">
                            Edit
                        </button>
                        <button onClick={onToggle} className="px-3 py-1 bg-white/10 text-white text-sm rounded-lg font-medium hover:bg-white/20 backdrop-blur">
                            {product.isAvailable ? 'Disable' : 'Enable'}
                        </button>
                    </div>
                </div>
            )}

            {/* Selection Checkbox */}
            <div className="absolute top-2 right-2 z-10">
                <input
                    type="checkbox"
                    checked={selected}
                    onChange={(e) => { e.stopPropagation(); onSelect(); }}
                    className="w-5 h-5 rounded border-slate-600 bg-slate-900/80 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
            </div>

            {/* Content */}
            <div className="p-4">
                <div className="flex justify-between items-start mb-1">
                    <h3 className="text-white font-semibold truncate pr-2">{product.name}</h3>
                    <StatusBadge type={product.isAvailable ? 'success' : 'neutral'}>
                        {product.isAvailable ? 'Active' : 'Hidden'}
                    </StatusBadge>
                </div>

                <p className="text-slate-400 text-xs mb-3">{categoryName}</p>

                <div className="flex items-center justify-between">
                    <span className="text-white font-mono font-medium">₹{product.price}</span>

                    <div className="flex gap-1">
                        <span className={`px-2 py-0.5 text-[10px] rounded uppercase tracking-wider font-semibold ${product.kitchenStation === 'hot' ? 'text-rose-400 bg-rose-500/10' :
                            product.kitchenStation === 'cold' ? 'text-indigo-400 bg-indigo-500/10' :
                                'text-amber-400 bg-amber-500/10'
                            }`}>
                            {product.kitchenStation}
                        </span>
                    </div>
                </div>
            </div>
        </GlassCard>
    );
}
