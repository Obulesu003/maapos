'use client';

import { useState, useEffect } from 'react';
import { getStockItems, createProduct, StockItem, getCategories, Category, getStockCategories, StockCategory } from '../../../lib/api';

interface ImportStockModalProps {
    onClose: () => void;
    onSuccess: () => void;
}

export default function ImportStockModal({ onClose, onSuccess }: ImportStockModalProps) {
    const [stockItems, setStockItems] = useState<StockItem[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [stockCategories, setStockCategories] = useState<StockCategory[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedStockItem, setSelectedStockItem] = useState<StockItem | null>(null);

    // Filters
    const [filterCategory, setFilterCategory] = useState<string>('all');

    // Form State
    const [price, setPrice] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [isVeg, setIsVeg] = useState(true);
    const [kitchenStation, setKitchenStation] = useState('hot');
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        loadData();
    }, []);

    async function loadData() {
        try {
            setIsLoading(true);
            const [stockData, categoryData, stockCatsData] = await Promise.all([
                getStockItems(),
                getCategories(),
                getStockCategories()
            ]);
            setStockItems(stockData);
            setCategories(categoryData);
            setStockCategories(stockCatsData);
            if (categoryData.length > 0) {
                setCategoryId(categoryData[0].id);
            }
        } catch (error) {
            console.error('Failed to load data:', error);
        } finally {
            setIsLoading(false);
        }
    }

    const filteredItems = stockItems.filter(item => {
        const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesCategory = filterCategory === 'all' || item.category === filterCategory; // Note: item.category is a string name in StockItem interface currently, or ID?
        // Checking api.ts: StockItem.category is string.
        // But getStockCategories returns objects with IDs.
        // Usually stockItem.category stores the Name or ID.
        // Let's assume it matches one of them. Ideally we simply compare strings if we don't have IDs on items.
        // If StockItem has category NAME, we compare with Filter NAME.
        // Let's check filter value logic below.
        return matchesSearch && matchesCategory;
    });

    async function handleImport() {
        if (!selectedStockItem || !price || !categoryId) return;

        try {
            setIsSubmitting(true);
            const formData = new FormData();
            formData.append('name', selectedStockItem.name);
            formData.append('price', price);
            formData.append('categoryId', categoryId);
            formData.append('isVeg', String(isVeg));
            formData.append('kitchenStation', kitchenStation);
            // Link to stock item if backend supports it, or just use name match
            // Ideally we should also set up the Recipe here, but for now we just create the Product.

            await createProduct(formData);
            onSuccess();
            onClose();
        } catch (error) {
            console.error('Failed to import product:', error);
            alert('Failed to import product');
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
            <div className="bg-slate-900 rounded-2xl w-full max-w-2xl border border-slate-800 flex flex-col max-h-[90vh]">

                {/* Header */}
                <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                    <h2 className="text-xl font-bold text-white">Import from Inventory</h2>
                    <button onClick={onClose} className="text-slate-400 hover:text-white">✕</button>
                </div>

                <div className="flex flex-1 overflow-hidden">

                    {/* Left: Stock List */}
                    <div className="w-1/2 border-r border-slate-800 flex flex-col">
                        <div className="p-4 border-b border-slate-800 space-y-3">
                            {/* Search */}
                            <input
                                type="text"
                                placeholder="Search stock..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                            />

                            {/* Category Filter */}
                            <select
                                value={filterCategory}
                                onChange={(e) => setFilterCategory(e.target.value)}
                                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                            >
                                <option value="all">All Stock Categories</option>
                                {stockCategories.map(cat => (
                                    <option key={cat.id} value={cat.name}>{cat.name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="flex-1 overflow-y-auto p-2">
                            {isLoading ? (
                                <div className="text-center py-4 text-slate-500">Loading...</div>
                            ) : filteredItems.length === 0 ? (
                                <div className="text-center py-4 text-slate-500">No items found</div>
                            ) : (
                                filteredItems.map(item => (
                                    <button
                                        key={item.id}
                                        onClick={() => {
                                            setSelectedStockItem(item);
                                            // Auto-fill price if available
                                            if (item.sellPrice) setPrice(item.sellPrice.toString());
                                            // Auto-select category if similarly named exists (smart match)
                                            const matchingCat = categories.find(c => c.name.toLowerCase() === item.category.toLowerCase());
                                            if (matchingCat) setCategoryId(matchingCat.id);
                                        }}
                                        className={`w-full text-left p-3 rounded-lg mb-1 transition-colors border border-transparent ${selectedStockItem?.id === item.id
                                                ? 'bg-indigo-600 text-white border-indigo-500'
                                                : 'hover:bg-slate-800 text-slate-300 border-slate-800'
                                            }`}
                                    >
                                        <div className="flex justify-between items-start">
                                            <div className="font-medium">{item.name}</div>
                                            <span className="text-[10px] uppercase bg-black/20 px-1.5 py-0.5 rounded text-white/50">{item.category}</span>
                                        </div>
                                        <div className="text-xs opacity-70 mt-1 flex justify-between">
                                            <span>{item.currentStock} {item.unit}</span>
                                            <span>₹{item.sellPrice}</span>
                                        </div>
                                    </button>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Right: Product Details */}
                    <div className="w-1/2 p-6 overflow-y-auto">
                        {selectedStockItem ? (
                            <div className="space-y-4">
                                <h3 className="font-bold text-lg text-white mb-4">New Product Details</h3>

                                <div>
                                    <label className="block text-sm text-slate-400 mb-1">Name</label>
                                    <input
                                        type="text"
                                        value={selectedStockItem.name}
                                        disabled
                                        className="w-full bg-slate-800/50 border border-slate-700 rounded px-3 py-2 text-slate-400 cursor-not-allowed"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm text-slate-400 mb-1">Selling Price (₹)</label>
                                    <input
                                        type="number"
                                        value={price}
                                        onChange={(e) => setPrice(e.target.value)}
                                        className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white focus:border-indigo-500 outline-none"
                                        placeholder="0.00"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm text-slate-400 mb-1">Category</label>
                                    <select
                                        value={categoryId}
                                        onChange={(e) => setCategoryId(e.target.value)}
                                        className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white focus:border-indigo-500 outline-none"
                                    >
                                        {categories.map(cat => (
                                            <option key={cat.id} value={cat.id}>{cat.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm text-slate-400 mb-2">Type</label>
                                    <div className="flex gap-4">
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input type="radio" checked={isVeg} onChange={() => setIsVeg(true)} />
                                            <span className="text-white">Veg</span>
                                        </label>
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input type="radio" checked={!isVeg} onChange={() => setIsVeg(false)} />
                                            <span className="text-white">Non-Veg</span>
                                        </label>
                                    </div>
                                </div>

                                <div className="pt-4">
                                    <button
                                        onClick={handleImport}
                                        disabled={isSubmitting || !price}
                                        className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-lg text-white font-bold"
                                    >
                                        {isSubmitting ? 'Importing...' : 'Import to Menu'}
                                    </button>
                                </div>

                            </div>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-slate-500">
                                <span className="text-4xl mb-2">👈</span>
                                <p>Select an item from inventory to import</p>
                            </div>
                        )}
                    </div>

                </div>
            </div>
        </div>
    );
}
