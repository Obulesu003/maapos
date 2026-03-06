'use client';

import { Product } from '../../../lib/api';
import { Sparkles, Plus } from 'lucide-react';

interface RecommendedProps {
    products: Product[];
    onAdd: (product: Product, variant: 'pack' | 'piece') => void;
}

export default function Recommended({ products, onAdd }: RecommendedProps) {
    if (products.length === 0) return null;

    return (
        <div className="mb-6">
            <div className="flex items-center gap-2 mb-3">
                <Sparkles className="w-4 h-4 text-amber-500 fill-amber-500" />
                <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider">Recommended for You</h3>
            </div>
            <div className="flex overflow-x-auto gap-4 -mx-4 px-4 pb-4 scrollbar-hide">
                {products.map(product => (
                    <div key={product.id} className="flex-shrink-0 w-60 bg-slate-800 rounded-xl overflow-hidden border border-slate-700 shadow-lg relative group">
                        <div className="h-32 bg-slate-700 relative">
                            {product.imageUrl ? (
                                <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-3xl">🍽️</div>
                            )}
                            <div className="absolute top-2 right-2 bg-amber-500 text-black text-xs font-bold px-2 py-1 rounded-full shadow-md">
                                Popular
                            </div>
                        </div>
                        <div className="p-3">
                            <h4 className="font-bold text-white truncate">{product.name}</h4>
                            <p className="text-slate-400 text-sm mt-1 mb-3 line-clamp-1">{product.description || 'Delicious choice!'}</p>
                            <div className="flex items-center justify-between mt-auto">
                                <span className="text-emerald-400 font-bold">₹{product.price}</span>
                                <button
                                    onClick={() => onAdd(product, 'pack')}
                                    className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white shadow-lg active:scale-95 transition-transform"
                                >
                                    <Plus className="w-5 h-5" />
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
