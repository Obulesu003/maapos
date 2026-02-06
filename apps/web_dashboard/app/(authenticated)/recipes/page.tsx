'use client';

import { useState, useEffect } from 'react';
import * as api from '../../lib/api';
import { Product, Ingredient, RecipeItem } from '../../lib/api';

export default function RecipesPage() {
    const [products, setProducts] = useState<Product[]>([]);
    const [ingredients, setIngredients] = useState<Ingredient[]>([]);
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [recipe, setRecipe] = useState<{ ingredientId: string; ingredientName: string; quantity: string }[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            setLoading(true);
            const [prods, ings] = await Promise.all([
                api.getProducts(),
                api.getIngredients(),
            ]);
            setProducts(prods);
            setIngredients(ings);
        } catch (err) {
            console.error('Failed to load data:', err);
        } finally {
            setLoading(false);
        }
    };

    const selectProduct = async (product: Product) => {
        setSelectedProduct(product);
        try {
            const recipeItems = await api.getProductRecipe(product.id);
            setRecipe(recipeItems.map(r => ({
                ingredientId: r.ingredientId,
                ingredientName: r.ingredientName,
                quantity: String(r.quantity),
            })));
        } catch {
            setRecipe([]);
        }
    };

    const addIngredient = (ing: Ingredient) => {
        if (recipe.find(r => r.ingredientId === ing.id)) return; // Already added
        setRecipe([...recipe, {
            ingredientId: ing.id,
            ingredientName: ing.name,
            quantity: '1',
        }]);
    };

    const updateQuantity = (ingredientId: string, quantity: string) => {
        setRecipe(recipe.map(r => r.ingredientId === ingredientId ? { ...r, quantity } : r));
    };

    const removeIngredient = (ingredientId: string) => {
        setRecipe(recipe.filter(r => r.ingredientId !== ingredientId));
    };

    const saveRecipe = async () => {
        if (!selectedProduct) return;
        setSaving(true);
        try {
            await api.saveProductRecipe(
                selectedProduct.id,
                recipe.map(r => ({
                    ingredientId: r.ingredientId,
                    quantity: Number(r.quantity),
                }))
            );
            alert('Recipe saved successfully!');
        } catch (err) {
            console.error('Failed to save recipe:', err);
            alert('Failed to save recipe');
        } finally {
            setSaving(false);
        }
    };

    const filteredProducts = products.filter(p =>
        p.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-900 p-8 flex items-center justify-center">
                <div className="text-white">Loading...</div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-900 p-8">
            <div className="max-w-6xl mx-auto">
                {/* Header */}
                <div className="flex justify-between items-center mb-8">
                    <div>
                        <h1 className="text-3xl font-bold text-white">🍔 Recipe Builder</h1>
                        <p className="text-slate-400">Link products to ingredients for auto-deduction</p>
                    </div>
                    <a href="/inventory" className="px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-600">
                        ← Back to Inventory
                    </a>
                </div>

                <div className="grid grid-cols-3 gap-6">
                    {/* Products List */}
                    <div className="bg-slate-800 rounded-xl p-4">
                        <h2 className="text-lg font-medium text-white mb-4">📦 Products</h2>
                        <input
                            type="text"
                            placeholder="Search products..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full bg-slate-700 text-white rounded-lg px-3 py-2 mb-4"
                        />
                        <div className="space-y-2 max-h-[500px] overflow-y-auto">
                            {filteredProducts.map(product => (
                                <button
                                    key={product.id}
                                    onClick={() => selectProduct(product)}
                                    className={`w-full text-left px-3 py-2 rounded-lg transition ${selectedProduct?.id === product.id
                                        ? 'bg-indigo-600 text-white'
                                        : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                                        }`}
                                >
                                    <div className="font-medium">{product.name}</div>
                                    <div className="text-xs text-slate-400">₹{product.price}</div>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Recipe Builder */}
                    <div className="bg-slate-800 rounded-xl p-4">
                        <h2 className="text-lg font-medium text-white mb-4">
                            {selectedProduct ? `📝 Recipe: ${selectedProduct.name}` : '📝 Select a Product'}
                        </h2>
                        {selectedProduct ? (
                            <>
                                {recipe.length === 0 ? (
                                    <div className="text-center py-8 text-slate-400">
                                        <p>No ingredients added yet</p>
                                        <p className="text-sm mt-2">Add from the list on the right →</p>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {recipe.map(item => (
                                            <div key={item.ingredientId} className="flex items-center gap-2 bg-slate-700 rounded-lg p-3">
                                                <div className="flex-1 text-white">{item.ingredientName}</div>
                                                <input
                                                    type="number"
                                                    value={item.quantity}
                                                    onChange={(e) => updateQuantity(item.ingredientId, e.target.value)}
                                                    className="w-20 bg-slate-600 text-white rounded px-2 py-1 text-center"
                                                    min="0.1"
                                                    step="0.1"
                                                />
                                                <button
                                                    onClick={() => removeIngredient(item.ingredientId)}
                                                    className="text-red-400 hover:text-red-300 px-2"
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                <button
                                    onClick={saveRecipe}
                                    disabled={saving}
                                    className="w-full mt-4 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                                >
                                    {saving ? 'Saving...' : '💾 Save Recipe'}
                                </button>
                            </>
                        ) : (
                            <div className="text-center py-12 text-slate-400">
                                <div className="text-4xl mb-4">👈</div>
                                <p>Select a product to edit its recipe</p>
                            </div>
                        )}
                    </div>

                    {/* Ingredients List */}
                    <div className="bg-slate-800 rounded-xl p-4">
                        <h2 className="text-lg font-medium text-white mb-4">🥬 Ingredients</h2>
                        <div className="space-y-2 max-h-[500px] overflow-y-auto">
                            {ingredients.map(ing => {
                                const isAdded = recipe.find(r => r.ingredientId === ing.id);
                                return (
                                    <button
                                        key={ing.id}
                                        onClick={() => addIngredient(ing)}
                                        disabled={!selectedProduct || !!isAdded}
                                        className={`w-full text-left px-3 py-2 rounded-lg transition ${isAdded
                                            ? 'bg-green-500/20 text-green-400 border border-green-500/50'
                                            : 'bg-slate-700 text-slate-300 hover:bg-slate-600 disabled:opacity-50'
                                            }`}
                                    >
                                        <div className="flex justify-between">
                                            <span>{ing.name}</span>
                                            {isAdded && <span>✓</span>}
                                        </div>
                                        <div className="text-xs text-slate-400">{ing.unit} • ₹{ing.costPerUnit}</div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Info Box */}
                <div className="mt-6 bg-indigo-500/20 border border-indigo-500/50 rounded-xl p-4">
                    <h3 className="text-indigo-400 font-medium mb-2">💡 How it works</h3>
                    <p className="text-slate-300 text-sm">
                        When a customer orders a product, the ingredients in its recipe will be automatically
                        deducted from your inventory. For example: If &quot;Veg Burger&quot; uses 1 Patty + 2 Buns,
                        selling 5 burgers will deduct 5 patties and 10 buns.
                    </p>
                </div>
            </div>
        </div>
    );
}
