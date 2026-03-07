'use client';

import { Product } from '../../../lib/api';
import { Plus, Minus, Leaf, Drumstick, Salad } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';

export type PackVariation = { name: string; price: number; piecesPerPack: number };

interface GuestMenuGridProps {
    products: Product[];
    onAdd: (product: Product, variant: 'pack' | 'piece', packVariation?: PackVariation) => void;
    onUpdateQuantity: (productId: string, variant: string, delta: number) => void;
    getItemQuantity: (productId: string, variant: string) => number;
}

export default function GuestMenuGrid({ products, onAdd, onUpdateQuantity, getItemQuantity }: GuestMenuGridProps) {
    if (products.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-20 text-slate-500 opacity-60">
                <Salad className="w-16 h-16 mb-4 grayscale opacity-30 stroke-1" />
                <p className="font-medium text-sm">No items found</p>
                <p className="text-xs">Try different filters</p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 pb-32">
            <AnimatePresence mode='popLayout'>
                {products.map(product => (
                    product ? (
                        <GuestProductCard
                            key={product.id}
                            product={product}
                            onAdd={onAdd}
                            onUpdateQuantity={onUpdateQuantity}
                            getItemQuantity={getItemQuantity}
                        />
                    ) : null
                ))}
            </AnimatePresence>
        </div>
    );
}

function GuestProductCard({ product, onAdd, onUpdateQuantity, getItemQuantity }: {
    product: Product,
    onAdd: (p: Product, v: 'pack' | 'piece', packVariation?: PackVariation) => void,
    onUpdateQuantity: (pid: string, v: string, d: number) => void,
    getItemQuantity: (pid: string, v: string) => number
}) {
    const [imgError, setImgError] = useState(false);
    const [saleMode, setSaleMode] = useState<'pack' | 'piece'>('pack');
    const [selectedPackIdx, setSelectedPackIdx] = useState(0);

    const packVariations: PackVariation[] = product.packVariations || [];
    const hasMultiplePacks = packVariations.length >= 2;
    const hasPieceVariant = !!product.pricePerPiece && product.pricePerPiece > 0;

    const selectedPack = hasMultiplePacks ? packVariations[selectedPackIdx] : null;
    const currentPrice = saleMode === 'piece'
        ? (product.pricePerPiece || product.price)
        : (selectedPack?.price ?? product.price);

    // Unique cart key: 'piece', 'pack', 'pack_10', 'pack_20', etc.
    const variantKey = saleMode === 'piece' ? 'piece'
        : hasMultiplePacks ? `pack_${selectedPack?.piecesPerPack}` : 'pack';
    const quantity = getItemQuantity(product.id, variantKey);

    return (
        <motion.div
            layout
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="group relative bg-slate-900/40 border border-white/5 rounded-2xl overflow-hidden hover:border-white/10 transition-colors"
        >
            {/* Image Container 4:3 Aspect Ratio */}
            <div className="aspect-[4/3] w-full relative bg-slate-800 pointer-events-none">
                {product.imageUrl && !imgError ? (
                    <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        onError={() => setImgError(true)}
                        loading="lazy"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center bg-slate-800">
                        {product.isVeg ? (
                            <Leaf className="w-8 h-8 text-emerald-500/20" />
                        ) : (
                            <Drumstick className="w-8 h-8 text-rose-500/20" />
                        )}
                    </div>
                )}

                {/* Veg/Non-Veg Indicator */}
                <div className={`absolute top-2 left-2 w-2.5 h-2.5 rounded-full shadow-sm border border-black/20 ${product.isVeg ? 'bg-emerald-500 shadow-emerald-500/50' : 'bg-rose-500 shadow-rose-500/50'
                    }`} />

                {/* Variant Toggle (Overlay) */}
                {(hasMultiplePacks || hasPieceVariant) && (
                    <div className="absolute bottom-2 left-2 right-2 flex bg-black/60 backdrop-blur-sm rounded-lg p-1 gap-1 pointer-events-auto overflow-x-auto">
                        {hasMultiplePacks ? (
                            packVariations.map((pv, idx) => (
                                <button
                                    key={pv.piecesPerPack}
                                    onClick={(e) => { e.stopPropagation(); setSaleMode('pack'); setSelectedPackIdx(idx); }}
                                    className={`flex-1 text-[10px] py-1 rounded-md transition-colors whitespace-nowrap ${saleMode === 'pack' && selectedPackIdx === idx ? 'bg-white text-black font-bold' : 'text-white/70 hover:bg-white/10'}`}
                                >
                                    {pv.name}
                                </button>
                            ))
                        ) : (
                            <button
                                onClick={(e) => { e.stopPropagation(); setSaleMode('pack'); }}
                                className={`flex-1 text-[10px] py-1 rounded-md transition-colors ${saleMode === 'pack' ? 'bg-white text-black font-bold' : 'text-white/70 hover:bg-white/10'}`}
                            >
                                Pack
                            </button>
                        )}
                        {hasPieceVariant && (
                            <button
                                onClick={(e) => { e.stopPropagation(); setSaleMode('piece'); }}
                                className={`flex-1 text-[10px] py-1 rounded-md transition-colors ${saleMode === 'piece' ? 'bg-white text-black font-bold' : 'text-white/70 hover:bg-white/10'}`}
                            >
                                Loose
                            </button>
                        )}
                    </div>
                )}
            </div>

            {/* Content */}
            <div className="p-3">
                <h3 className="font-medium text-slate-200 text-sm leading-snug line-clamp-2 min-h-[2.5em] mb-2">
                    {product.name}
                </h3>

                <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-400 text-sm">₹{currentPrice}</span>

                    {/* Quantity Controls */}
                    {quantity > 0 ? (
                        <div className="flex items-center bg-slate-800 rounded-full border border-white/10 shadow-lg overflow-hidden h-8">
                            <button
                                onClick={() => onUpdateQuantity(product.id, variantKey, -1)}
                                className="w-8 h-full flex items-center justify-center hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                            >
                                <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center text-xs font-bold text-white tabular-nums">{quantity}</span>
                            <button
                                onClick={() => onUpdateQuantity(product.id, variantKey, 1)}
                                className="w-8 h-full flex items-center justify-center hover:bg-white/10 text-emerald-400 hover:text-emerald-300 transition-colors"
                            >
                                <Plus className="w-3 h-3" />
                            </button>
                        </div>
                    ) : (
                        <button
                            onClick={() => onAdd(product, saleMode, selectedPack || undefined)}
                            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white flex items-center justify-center transition-all active:scale-95 shadow-lg border border-white/5"
                        >
                            <Plus className="w-4 h-4" />
                        </button>
                    )}
                </div>
            </div>
        </motion.div>
    );
}
