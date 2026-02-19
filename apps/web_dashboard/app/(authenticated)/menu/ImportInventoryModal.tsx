import { useState, useEffect } from 'react';
import * as api from '../../lib/api';
import { StockItem, Category, StockCategory } from '../../lib/api';
import { PRODUCT_DATABASE } from '../../lib/product_db';
import { useToastActions } from '../../lib/toast-context';

interface ImportInventoryModalProps {
    categories: Category[]; // To map new products to categories
    existingProductNames: Set<string>; // To avoid duplicates
    onClose: () => void;
    onImportComplete: () => void;
}

export function ImportInventoryModal({ categories, existingProductNames, onClose, onImportComplete }: ImportInventoryModalProps) {
    const { success, error: showError } = useToastActions();
    const [stockItems, setStockItems] = useState<StockItem[]>([]);
    const [stockCategories, setStockCategories] = useState<StockCategory[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
    const [targetCategory, setTargetCategory] = useState<string>(categories[0]?.id || '');
    const [filterCategory, setFilterCategory] = useState<string>('all');

    useEffect(() => {
        fetchStock();
    }, []);

    const fetchStock = async () => {
        setLoading(true);
        try {
            const [items, stockCats] = await Promise.all([
                api.getStockItems(),
                api.getStockCategories()
            ]);

            // Filter only sellable items and those NOT already in menu (by name)
            const sellable = items.filter(
                i => (i.category !== 'Ingredient') &&
                    !existingProductNames.has(i.name)
            );
            setStockItems(sellable);
            setStockCategories(stockCats);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleToggle = (id: string) => {
        const newSet = new Set(selectedItems);
        if (newSet.has(id)) newSet.delete(id);
        else newSet.add(id);
        setSelectedItems(newSet);
    };



    // Helper to flatten items and variants
    const getFlattenedItems = (): { id: string, name: string, stockItemName: string, sellPrice: number, stock: number, unit: string, category: string, isVariant: boolean, stockId: string, pricePerPiece?: number, piecesPerPack?: number, imageUrl: string }[] => {
        const flattened: any[] = [];
        stockItems.forEach(item => {
            // Add Main Item
            // If it has a per-piece price, we treat the main entry as the Pack (based on sellPrice)
            // but we ALSO add a dedicated "Single Piece" entry.
            const hasPiecePrice = item.pricePerPiece && Number(item.pricePerPiece) > 0;

            // Image Sourcing Logic
            let imageUrl = item.imageUrl || '';
            if (!imageUrl) {
                const brandData = PRODUCT_DATABASE.find(prev => item.name.toLowerCase().includes(prev.brand.toLowerCase()));
                if (brandData) {
                    const variety = brandData.variants.find(v => item.name.toLowerCase().includes(v.toLowerCase()));
                    imageUrl = (variety && (brandData.images as any)?.[variety]) || brandData.images?.default || '';
                }
            }

            flattened.push({
                id: item.id,
                name: item.name, // Keep original name, let POS handle (Pack vs Piece) display
                stockItemName: item.name,
                sellPrice: item.sellPrice,
                stock: item.currentStock,
                unit: item.unit,
                category: item.category,
                isVariant: false,
                stockId: item.id,
                pricePerPiece: hasPiecePrice ? Number(item.pricePerPiece) : undefined,
                piecesPerPack: hasPiecePrice ? (item.piecesPerPack || 1) : 1,
                imageUrl
            });

            // Add Variants
            if (item.variants && item.variants.length > 0) {
                item.variants.forEach(variant => {
                    if (variant.isActive !== false) {
                        flattened.push({
                            id: variant.id,
                            name: `${item.name} - ${variant.name}`,
                            stockItemName: item.name,
                            sellPrice: variant.sellPrice || 0,
                            stock: variant.currentStock,
                            unit: 'unit',
                            category: item.category,
                            isVariant: true,
                            stockId: item.id,
                            pricePerPiece: undefined,
                            piecesPerPack: variant.piecesPerPack || 1,
                            imageUrl
                        });
                    }
                });
            }
        });
        return flattened;
    };

    const allOptions = getFlattenedItems();

    // Filter logic on flattened
    const filteredOptions = allOptions.filter(opt => {
        if (existingProductNames.has(opt.name)) return false;
        if (filterCategory !== 'all' && opt.category !== filterCategory) return false;

        // SMART DEDUPLICATION:
        // If it's a "Loose" or "Piece" variant/name, only show it if the brand doesn't have a per-piece price
        const isLoose = opt.name.toLowerCase().includes('(loose)') || opt.name.toLowerCase().includes('piece');
        const mainItem = stockItems.find(s => s.id === opt.stockId);
        if (isLoose && mainItem?.pricePerPiece && Number(mainItem.pricePerPiece) > 0) {
            return false; // Skip it! The Pack card handles it now.
        }

        return true;
    });

    const handleImportFlattened = async () => {
        if (selectedItems.size === 0) return;
        setLoading(true);
        try {
            const itemsToImport = filteredOptions
                .filter(i => selectedItems.has(i.id))
                .map(i => ({
                    name: i.name,
                    price: i.sellPrice,
                    categoryId: targetCategory,
                    description: `Imported from Inventory (${i.stockItemName})`,
                    isVeg: true,
                    isAvailable: true,
                    kitchenStation: 'bar' as 'bar' | 'hot' | 'cold' | 'prep',
                    // Link to the entity that owns the stock (Variant or Main Item)
                    recipeIngredientId: i.isVariant ? i.id : i.stockId,
                    pricePerPiece: i.pricePerPiece,
                    pieces_per_pack: i.piecesPerPack,
                    imageUrl: i.imageUrl
                }));

            await api.bulkCreateProducts(itemsToImport);
            success(`Imported ${itemsToImport.length} items to menu`);
            onImportComplete();
            onClose();
        } catch (err) {
            console.error(err);
            showError('Failed to import products');
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[90vh]">
                <div className="p-6 border-b border-slate-700 flex justify-between items-center">
                    <div>
                        <h2 className="text-xl font-bold text-white">Import from Inventory</h2>
                        <p className="text-sm text-slate-400">Select stock items to create as Menu Products. (Auto-creates Recipe)</p>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl">&times;</button>
                </div>

                <div className="p-4 bg-slate-800 border-b border-slate-700 flex gap-4 items-center">
                    <span className="text-slate-300 text-sm">Target Category for New Items:</span>
                    <select
                        value={targetCategory}
                        onChange={e => setTargetCategory(e.target.value)}
                        className="bg-slate-900 text-white border border-slate-700 rounded px-3 py-1 text-sm focus:border-indigo-500"
                    >
                        {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <div className="flex-1"></div>

                    {/* Source Category Filter */}
                    <span className="text-slate-300 text-sm ml-4">Filter Stock:</span>
                    <select
                        value={filterCategory}
                        onChange={e => setFilterCategory(e.target.value)}
                        className="bg-slate-900 text-white border border-slate-700 rounded px-3 py-1 text-sm focus:border-indigo-500 mr-4"
                    >
                        <option value="all">All Categories</option>
                        {stockCategories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                    </select>

                    <button onClick={() => setSelectedItems(new Set(filteredOptions.map(i => i.id)))} className="text-indigo-400 text-sm hover:text-indigo-300">Select All</button>
                </div>

                <div className="flex-1 overflow-y-auto p-6">
                    {loading ? <div className="text-center text-slate-400">Loading inventory...</div> :
                        filteredOptions.length === 0 ? <div className="text-center text-slate-500">No items found.</div> :
                            (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {filteredOptions.map(item => (
                                        <div
                                            key={item.id}
                                            onClick={() => handleToggle(item.id)}
                                            className={`p-3 rounded-lg border cursor-pointer transition-all ${selectedItems.has(item.id) ? 'bg-indigo-600/20 border-indigo-500' : 'bg-slate-800 border-slate-700 hover:border-slate-600'}`}
                                        >
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <h3 className="font-medium text-white">{item.name}</h3>
                                                    {item.isVariant && <span className="text-xs bg-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded ml-0">Variant</span>}
                                                </div>
                                                {selectedItems.has(item.id) && <span className="text-indigo-400">✓</span>}
                                            </div>
                                            <div className="text-sm text-slate-400 mt-1">₹{item.sellPrice}</div>
                                            <div className="text-xs text-slate-500 mt-2">Stock: {item.stock} {item.unit}</div>
                                        </div>
                                    ))}
                                </div>
                            )
                    }
                </div>

                <div className="p-6 border-t border-slate-700 flex justify-end gap-3">
                    <button onClick={onClose} className="px-4 py-2 text-slate-400 hover:text-white">Cancel</button>
                    <button onClick={handleImportFlattened} disabled={loading || selectedItems.size === 0} className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium disabled:opacity-50">
                        Import {selectedItems.size} Items
                    </button>
                </div>
            </div>
        </div>
    );
}
