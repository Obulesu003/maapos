'use client';

import { useState, useEffect } from 'react';
import { getIngredients, getProductRecipe, saveProductRecipe, Ingredient, RecipeItem } from '../../../../lib/api';

interface RecipeEditorProps {
    productId: string;
}

export default function RecipeEditor({ productId }: RecipeEditorProps) {
    const [ingredients, setIngredients] = useState<Ingredient[]>([]);
    const [recipe, setRecipe] = useState<{ ingredientId: string; quantity: number }[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        loadData();
    }, [productId]);

    async function loadData() {
        try {
            setIsLoading(true);
            const [allIngredients, existingRecipe] = await Promise.all([
                getIngredients(),
                getProductRecipe(productId)
            ]);
            setIngredients(allIngredients);
            setRecipe(existingRecipe.map(r => ({ ingredientId: r.ingredientId, quantity: r.quantity })));
        } catch (error) {
            console.error('Failed to load recipe data:', error);
        } finally {
            setIsLoading(false);
        }
    }

    function handleAddIngredient() {
        setRecipe([...recipe, { ingredientId: '', quantity: 1 }]);
    }

    function handleRemoveIngredient(index: number) {
        const newRecipe = [...recipe];
        newRecipe.splice(index, 1);
        setRecipe(newRecipe);
    }

    function handleChange(index: number, field: 'ingredientId' | 'quantity', value: any) {
        const newRecipe = [...recipe];
        newRecipe[index] = { ...newRecipe[index], [field]: value };
        setRecipe(newRecipe);
    }

    async function handleSave() {
        try {
            setIsSaving(true);
            // Filter out empty rows
            const validRecipe = recipe.filter(r => r.ingredientId && r.quantity > 0);
            await saveProductRecipe(productId, validRecipe);
            alert('Recipe saved successfully!');
        } catch (error) {
            console.error('Failed to save recipe:', error);
            alert('Failed to save recipe');
        } finally {
            setIsSaving(false);
        }
    }

    const totalCost = recipe.reduce((sum, item) => {
        const ing = ingredients.find(i => i.id === item.ingredientId);
        return sum + (item.quantity * (ing?.costPerUnit || 0));
    }, 0);

    if (isLoading) return <div className="p-4 text-center text-slate-400">Loading recipe...</div>;

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-white">Recipe & Costing</h3>
                <span className="text-emerald-400 font-bold">Est. Cost: ₹{totalCost.toFixed(2)}</span>
            </div>

            <div className="bg-slate-800/50 rounded-xl border border-slate-800 overflow-hidden">
                <table className="w-full">
                    <thead className="bg-slate-800 text-xs uppercase text-slate-400 font-medium">
                        <tr>
                            <th className="p-3 text-left">Ingredient</th>
                            <th className="p-3 text-left">Qty</th>
                            <th className="p-3 text-left">Unit</th>
                            <th className="p-3 text-left">Cost</th>
                            <th className="p-3 w-10"></th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                        {recipe.map((row, index) => {
                            const selectedIng = ingredients.find(i => i.id === row.ingredientId);
                            const rowCost = row.quantity * (selectedIng?.costPerUnit || 0);

                            return (
                                <tr key={index}>
                                    <td className="p-2">
                                        <select
                                            value={row.ingredientId}
                                            onChange={(e) => handleChange(index, 'ingredientId', e.target.value)}
                                            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-sm"
                                        >
                                            <option value="">Select Ingredient...</option>
                                            {ingredients.map(ing => (
                                                <option key={ing.id} value={ing.id}>{ing.name}</option>
                                            ))}
                                        </select>
                                    </td>
                                    <td className="p-2">
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={row.quantity}
                                            onChange={(e) => handleChange(index, 'quantity', parseFloat(e.target.value) || 0)}
                                            className="w-20 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-sm"
                                        />
                                    </td>
                                    <td className="p-3 text-slate-400 text-sm">
                                        {selectedIng?.unit || '-'}
                                    </td>
                                    <td className="p-3 text-slate-300 text-sm">
                                        ₹{rowCost.toFixed(2)}
                                    </td>
                                    <td className="p-2 text-center">
                                        <button
                                            onClick={() => handleRemoveIngredient(index)}
                                            className="text-slate-500 hover:text-red-400"
                                        >
                                            ✕
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>

                {recipe.length === 0 && (
                    <div className="p-8 text-center text-slate-500 text-sm">
                        No ingredients linked yet.
                    </div>
                )}

                <div className="p-3 bg-slate-800/50 border-t border-slate-800">
                    <button
                        onClick={handleAddIngredient}
                        className="text-sm text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1"
                    >
                        + Add Ingredient
                    </button>
                </div>
            </div>

            <div className="flex justify-end pt-2">
                <button
                    onClick={handleSave}
                    disabled={isSaving}
                    className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-medium transition-all"
                >
                    {isSaving ? 'Saving...' : 'Save Recipe'}
                </button>
            </div>
        </div>
    );
}
