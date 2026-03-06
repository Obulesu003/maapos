'use client';

import { useState, useEffect, useRef } from 'react';
import { Product, Category, createProduct, updateProduct, getCategories } from '../../../../lib/api';
import ModifierManager from './ModifierManager';
import RecipeEditor from './RecipeEditor';

interface ProductModalProps {
    product?: Product | null;
    onClose: () => void;
    onSuccess: () => void;
}

export default function ProductModal({ product, onClose, onSuccess }: ProductModalProps) {
    const [activeTab, setActiveTab] = useState<'general' | 'modifiers' | 'recipe'>('general');
    const [categories, setCategories] = useState<Category[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    // Form State
    const [name, setName] = useState(product?.name || '');
    const [price, setPrice] = useState(product?.price?.toString() || '');
    const [categoryId, setCategoryId] = useState(product?.categoryId || '');
    const [description, setDescription] = useState(product?.description || '');
    const [isVeg, setIsVeg] = useState(product?.isVeg ?? true);
    const [kitchenStation, setKitchenStation] = useState(product?.kitchenStation || 'hot');
    const [nightSurcharge, setNightSurcharge] = useState(product?.nightSurcharge?.toString() || '');
    const [pricePerPiece, setPricePerPiece] = useState(product?.pricePerPiece?.toString() || '');
    const [piecesPerPack, setPiecesPerPack] = useState(product?.piecesPerPack?.toString() || '20');
    const [minOrderQty, setMinOrderQty] = useState(product?.minOrderQty?.toString() || '1');
    const [guestMinQty, setGuestMinQty] = useState(product?.guestMinQty?.toString() || '1');
    const [guestMaxQty, setGuestMaxQty] = useState(product?.guestMaxQty?.toString() || '');
    const [posMaxQty, setPosMaxQty] = useState(product?.posMaxQty?.toString() || '');

    // Image State
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState(product?.imageUrl || '');

    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        loadCategories();
        return () => {
            if (previewUrl && previewUrl.startsWith('blob:')) {
                URL.revokeObjectURL(previewUrl);
            }
        };
    }, []);

    async function loadCategories() {
        try {
            const data = await getCategories();
            setCategories(data);
            if (!categoryId && data.length > 0 && !product) {
                setCategoryId(data[0].id);
            }
        } catch (error) {
            console.error('Failed to load categories');
        }
    }

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setImageFile(file);
            const url = URL.createObjectURL(file);
            setPreviewUrl(url);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name || !price || !categoryId) return;

        setIsLoading(true);
        try {
            const formData = new FormData();
            formData.append('name', name);
            formData.append('price', price);
            formData.append('categoryId', categoryId);
            formData.append('isVeg', String(isVeg));
            formData.append('kitchenStation', kitchenStation);
            formData.append('description', description);
            if (nightSurcharge) formData.append('nightSurcharge', nightSurcharge);
            if (pricePerPiece) formData.append('pricePerPiece', pricePerPiece);
            if (piecesPerPack) formData.append('piecesPerPack', piecesPerPack);
            formData.append('minOrderQty', minOrderQty || '1');
            formData.append('guestMinQty', guestMinQty || '1');
            if (guestMaxQty) formData.append('guestMaxQty', guestMaxQty);
            if (posMaxQty) formData.append('posMaxQty', posMaxQty);

            if (imageFile) {
                formData.append('image', imageFile);
            } else if (product?.imageUrl) {
                formData.append('imageUrl', product.imageUrl);
            }

            if (product) {
                await updateProduct(product.id, formData);
            } else {
                await createProduct(formData);
            }

            onSuccess();
            onClose();
        } catch (error) {
            console.error('Failed to save product:', error);
            alert('Failed to save product');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
            <div className="bg-slate-900 rounded-2xl w-full max-w-2xl border border-slate-800 flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="p-4 border-b border-slate-800 flex items-center justify-between shadow-sm bg-slate-900/50 rounded-t-2xl">
                    <h2 className="text-xl font-bold text-white">
                        {product ? 'Edit Item' : 'Add New Item'}
                    </h2>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                    >
                        ✕
                    </button>
                </div>

                {/* Tabs */}
                {product && (
                    <div className="flex border-b border-slate-800 px-6">
                        <button
                            onClick={() => setActiveTab('general')}
                            className={`pb-3 pt-4 px-4 text-sm font-medium border-b-2 transition-colors ${activeTab === 'general' ? 'border-indigo-500 text-white' : 'border-transparent text-slate-400 hover:text-slate-200'
                                }`}
                        >
                            General Info
                        </button>
                        <button
                            onClick={() => setActiveTab('modifiers')}
                            className={`pb-3 pt-4 px-4 text-sm font-medium border-b-2 transition-colors ${activeTab === 'modifiers' ? 'border-indigo-500 text-white' : 'border-transparent text-slate-400 hover:text-slate-200'
                                }`}
                        >
                            Modifiers
                        </button>
                        <button
                            onClick={() => setActiveTab('recipe')}
                            className={`pb-3 pt-4 px-4 text-sm font-medium border-b-2 transition-colors ${activeTab === 'recipe' ? 'border-indigo-500 text-white' : 'border-transparent text-slate-400 hover:text-slate-200'
                                }`}
                        >
                            Recipe & Cost
                        </button>
                    </div>
                )}

                {/* Scrollable Content */}
                <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
                    {activeTab === 'general' ? (
                        <form id="product-form" onSubmit={handleSubmit} className="space-y-6">

                            {/* Image Upload Section */}
                            <div className="flex gap-6 items-start">
                                <div
                                    onClick={() => fileInputRef.current?.click()}
                                    className="w-32 h-32 rounded-xl bg-slate-800 border-2 border-dashed border-slate-700 flex flex-col items-center justify-center cursor-pointer hover:border-indigo-500 hover:bg-slate-750 transition-all overflow-hidden relative group"
                                >
                                    {previewUrl ? (
                                        <>
                                            <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                                <span className="text-white text-xs font-medium">Change</span>
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <span className="text-2xl mb-1">📷</span>
                                            <span className="text-xs text-slate-400">Add Photo</span>
                                        </>
                                    )}
                                    <input
                                        type="file"
                                        ref={fileInputRef}
                                        className="hidden"
                                        accept="image/*"
                                        onChange={handleImageChange}
                                    />
                                </div>

                                <div className="flex-1 space-y-4">
                                    {/* Name */}
                                    <div>
                                        <label className="block text-sm font-medium text-slate-400 mb-1">Item Name</label>
                                        <input
                                            type="text"
                                            required
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                                            placeholder="e.g. Chicken Burger"
                                        />
                                    </div>

                                    {/* Price & Category Row */}
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-slate-400 mb-1">Price (₹)</label>
                                            <input
                                                type="number"
                                                required
                                                min="0"
                                                value={price}
                                                onChange={(e) => setPrice(e.target.value)}
                                                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                                                placeholder="0.00"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-slate-400 mb-1">Category</label>
                                            <select
                                                value={categoryId}
                                                onChange={(e) => setCategoryId(e.target.value)}
                                                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all appearance-none"
                                            >
                                                <option value="" disabled>Select Category</option>
                                                {categories.map(cat => (
                                                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Config Row */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-800/50 p-4 rounded-xl border border-slate-800">
                                {/* Veg Toggle */}
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-3">Dietary Type</label>
                                    <div className="flex gap-4">
                                        <label className="flex items-center gap-2 cursor-pointer group">
                                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${isVeg ? 'border-green-500' : 'border-slate-600'}`}>
                                                {isVeg && <div className="w-2.5 h-2.5 rounded-full bg-green-500" />}
                                            </div>
                                            <input type="radio" className="hidden" checked={isVeg} onChange={() => setIsVeg(true)} />
                                            <span className={`${isVeg ? 'text-white' : 'text-slate-400'} group-hover:text-white transition-colors`}>Veg 🥬</span>
                                        </label>

                                        <label className="flex items-center gap-2 cursor-pointer group">
                                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${!isVeg ? 'border-red-500' : 'border-slate-600'}`}>
                                                {!isVeg && <div className="w-2.5 h-2.5 rounded-full bg-red-500" />}
                                            </div>
                                            <input type="radio" className="hidden" checked={!isVeg} onChange={() => setIsVeg(false)} />
                                            <span className={`${!isVeg ? 'text-white' : 'text-slate-400'} group-hover:text-white transition-colors`}>Non-Veg 🍖</span>
                                        </label>
                                    </div>
                                </div>

                                {/* Station Select */}
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-2">Kitchen Station</label>
                                    <div className="flex gap-2">
                                        {['hot', 'cold', 'bar'].map(station => (
                                            <button
                                                key={station}
                                                type="button"
                                                onClick={() => setKitchenStation(station as any)}
                                                className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all border ${kitchenStation === station
                                                    ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/20'
                                                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700 hover:text-white'
                                                    }`}
                                            >
                                                {station}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Night Pricing Row */}
                            <div className="bg-purple-500/10 border border-purple-500/20 p-4 rounded-xl">
                                <label className="block text-sm font-medium text-purple-300 mb-1">Night Surcharge (₹)</label>
                                <div className="flex gap-4 items-center">
                                    <input
                                        type="number"
                                        min="0"
                                        value={nightSurcharge}
                                        onChange={(e) => setNightSurcharge(e.target.value)}
                                        className="w-full bg-slate-900 border border-purple-500/30 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all"
                                        placeholder="0.00"
                                    />
                                    <span className="text-xs text-purple-400 max-w-[200px]">
                                        Extra amount added automatically from 12 AM to 6 AM.
                                    </span>
                                </div>
                            </div>

                            {/* Multi-Unit Pricing (Loose) */}
                            <div className="bg-indigo-500/10 border border-indigo-500/20 p-4 rounded-xl">
                                <div className="flex items-center gap-2 mb-3">
                                    <span className="text-xl">🚬</span>
                                    <h3 className="text-sm font-bold text-indigo-300 uppercase tracking-wider">Loose Item Settings (Optional)</h3>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-400 mb-1">Loose Price (₹ per PC)</label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={pricePerPiece}
                                            onChange={(e) => setPricePerPiece(e.target.value)}
                                            className="w-full bg-slate-900 border border-indigo-500/30 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                                            placeholder="e.g. 18"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-400 mb-1">Pieces per Pack</label>
                                        <input
                                            type="number"
                                            min="1"
                                            value={piecesPerPack}
                                            onChange={(e) => setPiecesPerPack(e.target.value)}
                                            className="w-full bg-slate-900 border border-indigo-500/30 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                                            placeholder="e.g. 20"
                                        />
                                    </div>
                                </div>
                                {/* Min Order Quantity */}
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1">Min Order Qty</label>
                                    <input
                                        type="number"
                                        min="1"
                                        step="1"
                                        value={minOrderQty}
                                        onChange={(e) => setMinOrderQty(e.target.value)}
                                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                                        placeholder="1"
                                    />
                                    <p className="text-xs text-slate-500 mt-1">Minimum units per add-to-cart for POS (1 = no restriction)</p>
                                </div>
                                {/* Guest & POS Qty Limits */}
                                <div className="border-t border-white/5 pt-3">
                                    <p className="text-xs text-slate-400 font-medium mb-2 uppercase tracking-wider">Guest Menu Qty Limits</p>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="text-xs text-slate-500 block mb-1">Guest Min Qty</label>
                                            <input type="number" min="1" value={guestMinQty} onChange={e => setGuestMinQty(e.target.value)}
                                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="1" />
                                        </div>
                                        <div>
                                            <label className="text-xs text-slate-500 block mb-1">Guest Max Qty (blank = no limit)</label>
                                            <input type="number" min="1" value={guestMaxQty} onChange={e => setGuestMaxQty(e.target.value)}
                                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="No limit" />
                                        </div>
                                    </div>
                                    <p className="text-xs text-slate-400 font-medium mb-2 mt-3 uppercase tracking-wider">POS Qty Limits</p>
                                    <div>
                                        <label className="text-xs text-slate-500 block mb-1">POS Max Qty (blank = no limit)</label>
                                        <input type="number" min="1" value={posMaxQty} onChange={e => setPosMaxQty(e.target.value)}
                                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="No limit" />
                                    </div>
                                </div>
                                <p className="text-[10px] text-indigo-400/70 mt-3 italic">
                                    Used for inventory deduction: Selling 1 loose piece will deduct 1/{piecesPerPack || 20} of a pack.
                                </p>
                            </div>

                            {/* Description */}
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">Description (Optional)</label>
                                <textarea
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all resize-none h-24"
                                    placeholder="Brief description of the dish..."
                                />
                            </div>

                        </form>
                    ) : activeTab === 'modifiers' && product ? (
                        <ModifierManager productId={product.id} />
                    ) : activeTab === 'recipe' && product ? (
                        <RecipeEditor productId={product.id} />
                    ) : null}
                </div>

                {/* Footer (Only for General Tab) */}
                {
                    activeTab === 'general' && (
                        <div className="p-4 border-t border-slate-800 flex gap-3 bg-slate-900/50 rounded-b-2xl">
                            <button
                                type="button"
                                onClick={onClose}
                                className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 rounded-xl text-white font-medium transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                form="product-form"
                                disabled={isLoading}
                                className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl text-white font-medium shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center gap-2"
                            >
                                {isLoading ? (
                                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                ) : (
                                    <span>{product ? 'Update Item' : 'Create Item'}</span>
                                )}
                            </button>
                        </div>
                    )
                }
            </div >
        </div >
    );
}
