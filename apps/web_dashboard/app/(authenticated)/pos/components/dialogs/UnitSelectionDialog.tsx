'use client';

import { Product } from '../../../../lib/api';

interface UnitSelectionDialogProps {
    product: Product;
    onSelect: (option: { name: string; price: number; unit: 'pack' | 'piece'; pieces?: number }) => void;
    onClose: () => void;
}

export default function UnitSelectionDialog({ product, onSelect, onClose }: UnitSelectionDialogProps) {
    const variations = product.packVariations || [];

    // Detect if this is a cigarette-style product (has piecesPerPack > 1 or pricePerPiece)
    const isCigaretteStyle = variations.some(v => v.piecesPerPack > 1) ||
        (product.piecesPerPack && product.piecesPerPack > 1);

    // For general variants (Regular/Combo etc): no piecesPerPack context
    const isGeneralVariant = variations.length > 0 && !isCigaretteStyle;

    // Color palette for variant buttons
    const variantColors = [
        'bg-indigo-500/10 border-indigo-500/30 hover:bg-indigo-500/20 hover:border-indigo-500',
        'bg-purple-500/10 border-purple-500/30 hover:bg-purple-500/20 hover:border-purple-500',
        'bg-amber-500/10 border-amber-500/30 hover:bg-amber-500/20 hover:border-amber-500',
        'bg-cyan-500/10 border-cyan-500/30 hover:bg-cyan-500/20 hover:border-cyan-500',
    ];

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
            <div className="bg-slate-900/90 backdrop-blur-xl border border-white/10 rounded-3xl w-full max-w-sm shadow-2xl flex flex-col overflow-hidden animate-in zoom-in duration-200">
                {/* Header */}
                <div className="p-6 pb-2 flex items-center justify-between">
                    <div>
                        <span className="text-xs font-bold text-indigo-400 uppercase tracking-widest">
                            {isGeneralVariant ? 'Select Option' : 'Select Size'}
                        </span>
                        <h2 className="text-xl font-bold text-white leading-tight">{product.name}</h2>
                    </div>
                    <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors">
                        ✕
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 space-y-3 max-h-[60vh] overflow-y-auto custom-scrollbar">

                    {isGeneralVariant ? (
                        /* General variant buttons (Regular, Combo, etc.) */
                        variations.map((v, i) => (
                            <button
                                key={i}
                                onClick={() => onSelect({ name: v.name, price: v.price, unit: 'pack' })}
                                className={`w-full group relative border rounded-2xl p-4 flex items-center justify-between transition-all ${variantColors[i % variantColors.length]}`}
                            >
                                <div className="text-left">
                                    <span className="block font-bold text-white">{v.name}</span>
                                </div>
                                <span className="font-bold text-white text-lg">₹{v.price}</span>
                            </button>
                        ))
                    ) : (
                        /* Cigarette/pack-style: show pack options */
                        <>
                            {/* Default pack if no 20-pack in variations */}
                            {!variations.some(v => v.piecesPerPack === 20 || v.name.includes('20')) && (
                                <button
                                    onClick={() => onSelect({ name: '20 Pack', price: product.price, unit: 'pack', pieces: product.piecesPerPack || 20 })}
                                    className="w-full group relative bg-indigo-500/10 border border-indigo-500/30 rounded-2xl p-4 flex items-center justify-between hover:bg-indigo-500/20 hover:border-indigo-500 transition-all"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="text-left">
                                            <span className="block font-bold text-white">20 Pack</span>
                                            <span className="text-xs text-slate-400">Regular pack</span>
                                        </div>
                                    </div>
                                    <span className="font-bold text-white text-lg">₹{product.price}</span>
                                </button>
                            )}

                            {/* Dynamic Variations (10 Pack etc) */}
                            {variations.map((v, i) => (
                                <button
                                    key={i}
                                    onClick={() => onSelect({ name: v.name, price: v.price, unit: 'pack', pieces: v.piecesPerPack })}
                                    className="w-full group relative bg-purple-500/10 border border-purple-500/30 rounded-2xl p-4 flex items-center justify-between hover:bg-purple-500/20 hover:border-purple-500 transition-all"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="text-left">
                                            <span className="block font-bold text-white">{v.name}</span>
                                            <span className="text-xs text-slate-400">Pack variant</span>
                                        </div>
                                    </div>
                                    <span className="font-bold text-white text-lg">₹{v.price}</span>
                                </button>
                            ))}
                        </>
                    )}

                    {/* Piece/Loose option (for cigarettes or items with pricePerPiece) */}
                    {product.pricePerPiece && product.pricePerPiece > 0 && (
                        <button
                            onClick={() => onSelect({ name: 'Loose / Piece', price: product.pricePerPiece!, unit: 'piece', pieces: product.piecesPerPack || 20 })}
                            className="w-full group relative bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 flex items-center justify-between hover:bg-emerald-500/20 hover:border-emerald-500 transition-all"
                        >
                            <div className="flex items-center gap-3">
                                <div className="text-left">
                                    <span className="block font-bold text-white">Loose</span>
                                    <span className="text-xs text-slate-400">Single piece</span>
                                </div>
                            </div>
                            <span className="font-bold text-white text-lg">₹{product.pricePerPiece}</span>
                        </button>
                    )}
                </div>

                {/* Footer */}
                <div className="p-6 pt-2 text-center">
                    <p className="text-xs text-slate-500">
                        {isGeneralVariant ? 'Select an option to add to cart' : 'Select a size to add to cart'}
                    </p>
                </div>
            </div>
        </div>
    );
}
