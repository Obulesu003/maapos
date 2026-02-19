import { useState, useEffect } from 'react';
import * as api from '../../lib/api';
import { Product, Category, ModifierGroup, StockItem, RecipeItem } from '../../lib/api';
import { useToastActions } from '../../lib/toast-context';

interface AddProductModalProps {
    product?: Product | null;
    categories: Category[];
    onClose: () => void;
    onSave: (formData: FormData) => void;
}

export function AddProductModal({ product, categories, onClose, onSave }: AddProductModalProps) {
    const { error: showError } = useToastActions();
    const [activeTab, setActiveTab] = useState<'basic' | 'modifiers' | 'recipe'>('basic');
    const [loading, setLoading] = useState(false);

    // Basic Form State
    const [formData, setFormData] = useState({
        name: product?.name || '',
        price: product?.price || '',
        categoryId: product?.categoryId || categories[0]?.id || '',
        description: product?.description || '',
        isVeg: product?.isVeg ?? false,
        kitchenStation: product?.kitchenStation || 'hot',
        imageUrl: product?.imageUrl || '',
        isAvailable: product?.isAvailable ?? true
    });
    const [imageFile, setImageFile] = useState<File | null>(null);

    // Variants State
    const [showVariants, setShowVariants] = useState(() => (product?.packVariations?.length ?? 0) > 0);
    const [variants, setVariants] = useState<{ name: string; price: number | string }[]>(() =>
        product?.packVariations?.map(v => ({ name: v.name, price: v.price })) || []
    );

    const addVariant = () => setVariants([...variants, { name: '', price: '' }]);
    const removeVariant = (idx: number) => setVariants(variants.filter((_, i) => i !== idx));
    const updateVariant = (idx: number, field: 'name' | 'price', value: string) => {
        const updated = [...variants];
        updated[idx] = { ...updated[idx], [field]: field === 'price' ? value : value };
        setVariants(updated);
    };

    // Modifiers State
    const [productModifiers, setProductModifiers] = useState<ModifierGroup[]>([]);
    const [allModifierGroups, setAllModifierGroups] = useState<ModifierGroup[]>([]);
    const [selectedGroupToAdd, setSelectedGroupToAdd] = useState('');

    // Recipe State
    const [recipe, setRecipe] = useState<RecipeItem[]>([]);
    const [stockItems, setStockItems] = useState<StockItem[]>([]);
    const [selectedIngredient, setSelectedIngredient] = useState('');
    const [ingredientQuantity, setIngredientQuantity] = useState('');

    useEffect(() => {
        if (product?.id) {
            if (activeTab === 'modifiers') fetchModifiers();
            if (activeTab === 'recipe') fetchRecipe();
        }
    }, [activeTab, product]);

    const fetchModifiers = async () => {
        if (!product) return;
        setLoading(true);
        try {
            const [linked, all] = await Promise.all([
                api.getProductModifiers(product.id),
                api.getModifierGroups()
            ]);
            setProductModifiers(linked);
            setAllModifierGroups(all);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const fetchRecipe = async () => {
        if (!product) return;
        setLoading(true);
        try {
            const [recipeData, stockData] = await Promise.all([
                api.getProductRecipe(product.id),
                api.getStockItems()
            ]);
            setRecipe(recipeData);
            setStockItems(stockData);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    // Basic Form Submit (Create/Update Product)
    const handleSubmitBasic = (e: React.FormEvent) => {
        e.preventDefault();
        const form = new FormData();
        form.append('name', formData.name);
        form.append('price', String(formData.price));
        form.append('categoryId', formData.categoryId);
        form.append('description', formData.description);
        form.append('isVeg', String(formData.isVeg));
        form.append('kitchenStation', formData.kitchenStation);
        form.append('isAvailable', String(formData.isAvailable));
        if (imageFile) form.append('image', imageFile);
        else if (formData.imageUrl) form.append('imageUrl', formData.imageUrl);

        // Append variants (packVariations)
        if (showVariants && variants.length > 0) {
            const validVariants = variants
                .filter(v => v.name.trim() && Number(v.price) > 0)
                .map(v => ({ name: v.name.trim(), price: Number(v.price), piecesPerPack: 1 }));
            form.append('packVariations', JSON.stringify(validVariants));
        } else {
            form.append('packVariations', JSON.stringify([]));
        }

        onSave(form);
    };

    // Link Modifier Group
    const handleLinkGroup = async () => {
        if (!product || !selectedGroupToAdd) return;
        try {
            await api.linkModifier(product.id, selectedGroupToAdd);
            fetchModifiers();
            setSelectedGroupToAdd('');
        } catch (err) {
            showError('Failed to link modifier group');
        }
    };

    // Add Ingredient to Recipe
    const handleAddIngredient = async () => {
        if (!product || !selectedIngredient || !ingredientQuantity) return;
        try {
            const newIngredients = [
                ...recipe.map(r => ({ ingredientId: r.ingredientId, quantity: r.quantity })),
                { ingredientId: selectedIngredient, quantity: Number(ingredientQuantity) }
            ];
            await api.saveProductRecipe(product.id, newIngredients);
            fetchRecipe();
            setSelectedIngredient('');
            setIngredientQuantity('');
        } catch (err) {
            showError('Failed to update recipe');
        }
    };

    // Remove Ingredient
    const handleRemoveIngredient = async (ingredientId: string) => {
        if (!product) return;
        try {
            const newIngredients = recipe
                .filter(r => r.ingredientId !== ingredientId)
                .map(r => ({ ingredientId: r.ingredientId, quantity: r.quantity }));
            await api.saveProductRecipe(product.id, newIngredients);
            fetchRecipe();
        } catch (err) {
            showError('Failed to remove ingredient');
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl shadow-2xl overflow-y-auto max-h-[90vh]">
                <div className="p-6 border-b border-slate-700 flex justify-between items-center">
                    <h2 className="text-xl font-bold text-white">{product ? 'Edit Product' : 'Add New Product'}</h2>
                    <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl">&times;</button>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-slate-700 px-6">
                    <button onClick={() => setActiveTab('basic')} className={`px-4 py-3 text-sm font-medium ${activeTab === 'basic' ? 'text-indigo-400 border-b-2 border-indigo-400' : 'text-slate-400 hover:text-white'}`}>Basic Info</button>

                    <button
                        onClick={() => setActiveTab('modifiers')}
                        disabled={!product}
                        className={`px-4 py-3 text-sm font-medium ${activeTab === 'modifiers' ? 'text-indigo-400 border-b-2 border-indigo-400' : 'text-slate-400 hover:text-white'} ${!product && 'opacity-50 cursor-not-allowed'}`}
                    >
                        Modifiers {product ? '' : '(Save First)'}
                    </button>

                    <button
                        onClick={() => setActiveTab('recipe')}
                        disabled={!product}
                        className={`px-4 py-3 text-sm font-medium ${activeTab === 'recipe' ? 'text-indigo-400 border-b-2 border-indigo-400' : 'text-slate-400 hover:text-white'} ${!product && 'opacity-50 cursor-not-allowed'}`}
                    >
                        Recipe {product ? '' : '(Save First)'}
                    </button>
                </div>

                <div className="p-6 min-h-[400px]">
                    {/* BASIC INFO TAB */}
                    {activeTab === 'basic' && (
                        <form onSubmit={handleSubmitBasic} className="space-y-4">
                            <div>
                                <label className="block text-sm text-slate-400 mb-1">Name</label>
                                <input type="text" required value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="w-full bg-slate-800 text-white rounded-lg px-3 py-2 border border-slate-700 focus:border-indigo-500" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm text-slate-400 mb-1">Price (₹)</label>
                                    <input type="number" required value={formData.price} onChange={e => setFormData({ ...formData, price: e.target.value })} className="w-full bg-slate-800 text-white rounded-lg px-3 py-2 border border-slate-700 focus:border-indigo-500" />
                                </div>
                                <div>
                                    <label className="block text-sm text-slate-400 mb-1">Category</label>
                                    <select value={formData.categoryId} onChange={e => setFormData({ ...formData, categoryId: e.target.value })} className="w-full bg-slate-800 text-white rounded-lg px-3 py-2 border border-slate-700 focus:border-indigo-500">
                                        {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm text-slate-400 mb-1">Description</label>
                                <textarea value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} className="w-full bg-slate-800 text-white rounded-lg px-3 py-2 border border-slate-700 focus:border-indigo-500 h-20" />
                            </div>
                            <div className='flex gap-6'>
                                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                                    <input type="checkbox" checked={formData.isVeg} onChange={e => setFormData({ ...formData, isVeg: e.target.checked })} className="rounded bg-slate-800 border-slate-700 text-green-500 focus:ring-green-500" />
                                    Vegetarian 🥬
                                </label>
                                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                                    <input type="checkbox" checked={formData.isAvailable} onChange={e => setFormData({ ...formData, isAvailable: e.target.checked })} className="rounded bg-slate-800 border-slate-700 text-indigo-500 focus:ring-indigo-500" />
                                    Available
                                </label>
                            </div>
                            <div>
                                <label className="block text-sm text-slate-400 mb-1">Kitchen Station</label>
                                <select value={formData.kitchenStation} onChange={e => setFormData({ ...formData, kitchenStation: e.target.value as any })} className="w-full bg-slate-800 text-white rounded-lg px-3 py-2 border border-slate-700 focus:border-indigo-500">
                                    <option value="hot">Hot Kitchen 🔥</option>
                                    <option value="cold">Cold Kitchen 🥗</option>
                                    <option value="bar">Bar 🍸</option>
                                    <option value="prep">Prep Station 🔪</option>
                                </select>
                            </div>
                            {/* Variants Section */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <label className="block text-sm text-slate-400">Variants (e.g. Regular / Combo)</label>
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={showVariants}
                                            onChange={e => {
                                                setShowVariants(e.target.checked);
                                                if (e.target.checked && variants.length === 0) addVariant();
                                            }}
                                            className="rounded bg-slate-800 border-slate-700 text-indigo-500 focus:ring-indigo-500"
                                        />
                                        <span className="text-xs text-slate-400">Enable</span>
                                    </label>
                                </div>
                                {showVariants && (
                                    <div className="space-y-2 p-3 border border-slate-700 rounded-lg bg-slate-800/50">
                                        {variants.map((v, idx) => (
                                            <div key={idx} className="flex gap-2 items-center">
                                                <input
                                                    type="text"
                                                    placeholder="Name (e.g. Regular)"
                                                    value={v.name}
                                                    onChange={e => updateVariant(idx, 'name', e.target.value)}
                                                    className="flex-1 bg-slate-800 text-white rounded-lg px-3 py-2 border border-slate-700 focus:border-indigo-500 text-sm"
                                                />
                                                <input
                                                    type="number"
                                                    placeholder="Price"
                                                    value={v.price}
                                                    onChange={e => updateVariant(idx, 'price', e.target.value)}
                                                    className="w-28 bg-slate-800 text-white rounded-lg px-3 py-2 border border-slate-700 focus:border-indigo-500 text-sm"
                                                />
                                                <button type="button" onClick={() => removeVariant(idx)} className="text-red-400 hover:text-red-300 text-lg px-1">&times;</button>
                                            </div>
                                        ))}
                                        <button type="button" onClick={addVariant} className="text-indigo-400 hover:text-indigo-300 text-sm font-medium">+ Add Variant</button>
                                    </div>
                                )}
                            </div>

                            <div className="space-y-3">
                                <label className="block text-sm text-slate-400">Product Image</label>
                                <div className="p-4 border border-slate-700 border-dashed rounded-lg bg-slate-800/50">
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={e => {
                                            if (e.target.files && e.target.files[0]) setImageFile(e.target.files[0]);
                                        }}
                                        className="block w-full text-sm text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-500/10 file:text-indigo-400 hover:file:bg-indigo-500/20 mb-2 cursor-pointer"
                                    />
                                    <div className="text-center text-xs text-slate-500 my-2">- OR -</div>
                                    <input
                                        type="url"
                                        value={formData.imageUrl}
                                        onChange={e => setFormData({ ...formData, imageUrl: e.target.value })}
                                        className="w-full bg-slate-800 text-white rounded-lg px-3 py-2 border border-slate-700 focus:border-indigo-500 text-sm"
                                        placeholder="Paste Image URL"
                                    />
                                </div>
                            </div>
                            <div className="pt-4 flex justify-end gap-3">
                                <button type="button" onClick={onClose} className="px-4 py-2 text-slate-400 hover:text-white">Cancel</button>
                                <button type="submit" disabled={!formData.name} className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium">Save Item</button>
                            </div>
                        </form>
                    )}

                    {/* MODIFIERS TAB */}
                    {activeTab === 'modifiers' && (
                        <div className="space-y-4">
                            <div className="flex gap-2">
                                <select
                                    value={selectedGroupToAdd}
                                    onChange={e => setSelectedGroupToAdd(e.target.value)}
                                    className="flex-1 bg-slate-800 text-white rounded px-3 py-2 border border-slate-700"
                                >
                                    <option value="">Select Modifier Group to Link...</option>
                                    {allModifierGroups.filter(g => !productModifiers.find(pm => pm.id === g.id)).map(g => (
                                        <option key={g.id} value={g.id}>{g.name} ({g.minSelect}-{g.maxSelect})</option>
                                    ))}
                                </select>
                                <button onClick={handleLinkGroup} disabled={!selectedGroupToAdd} className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-500 disabled:opacity-50">
                                    Link Group
                                </button>
                            </div>

                            <div className="space-y-2 max-h-[300px] overflow-y-auto">
                                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Linked Modifiers</h3>
                                {loading ? <div className="text-center py-4 text-slate-500">Loading...</div> :
                                    productModifiers.length === 0 ? <div className="text-center py-4 text-slate-500">No modifiers linked</div> :
                                        productModifiers.map(group => (
                                            <div key={group.id} className="bg-slate-800 p-3 rounded-lg border border-slate-700">
                                                <div className="flex justify-between items-center mb-2">
                                                    <span className="font-medium text-white">{group.name}</span>
                                                    <span className="text-xs bg-slate-700 px-2 py-1 rounded text-slate-300">Select: {group.minSelect}-{group.maxSelect}</span>
                                                </div>
                                                <div className="flex flex-wrap gap-2">
                                                    {group.options?.map(opt => (
                                                        <span key={opt.id} className="text-xs px-2 py-1 bg-slate-900 rounded border border-slate-700 text-slate-400">
                                                            {opt.name} (+₹{opt.price})
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                            </div>
                        </div>
                    )}

                    {/* RECIPE TAB */}
                    {activeTab === 'recipe' && (
                        <div className="space-y-4">
                            <div className="flex gap-2 items-end">
                                <div className="flex-1">
                                    <label className="block text-xs text-slate-400 mb-1">Ingredient</label>
                                    <select
                                        value={selectedIngredient}
                                        onChange={e => setSelectedIngredient(e.target.value)}
                                        className="w-full bg-slate-800 text-white rounded px-3 py-2 border border-slate-700"
                                    >
                                        <option value="">Select Ingredient...</option>
                                        {stockItems.map(item => (
                                            <option key={item.id} value={item.id}>{item.name} ({item.unit}) - Curr: {item.currentStock}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="w-24">
                                    <label className="block text-xs text-slate-400 mb-1">Quantity</label>
                                    <input
                                        type="number"
                                        value={ingredientQuantity}
                                        onChange={e => setIngredientQuantity(e.target.value)}
                                        className="w-full bg-slate-800 text-white rounded px-3 py-2 border border-slate-700"
                                        placeholder="0.00"
                                    />
                                </div>
                                <button onClick={handleAddIngredient} disabled={!selectedIngredient || !ingredientQuantity} className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-500 disabled:opacity-50">
                                    Add
                                </button>
                            </div>

                            <div className="mt-4">
                                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-2">Recipe Ingredients</h3>
                                <div className="bg-slate-800 rounded-lg border border-slate-700 overflow-hidden">
                                    <table className="w-full text-sm text-left text-slate-300">
                                        <thead className="bg-slate-900/50 text-slate-400">
                                            <tr>
                                                <th className="p-3">Ingredient</th>
                                                <th className="p-3">Quantity</th>
                                                <th className="p-3 text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-700">
                                            {loading ? <tr><td colSpan={3} className="p-4 text-center">Loading...</td></tr> :
                                                recipe.length === 0 ? <tr><td colSpan={3} className="p-4 text-center text-slate-500">No ingredients linked</td></tr> :
                                                    recipe.map(item => (
                                                        <tr key={item.ingredientId}>
                                                            <td className="p-3">{item.ingredientName}</td>
                                                            <td className="p-3 font-mono text-indigo-400">{item.quantity} {item.ingredientUnit}</td>
                                                            <td className="p-3 text-right">
                                                                <button onClick={() => handleRemoveIngredient(item.ingredientId)} className="text-red-400 hover:text-red-300">&times;</button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
}
