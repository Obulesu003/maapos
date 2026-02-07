'use client';

import { useState, useEffect } from 'react';
import { Category, getCategories, createCategory, updateCategory, deleteCategory } from '../../../../lib/api';

interface CategoryManagerModalProps {
    onClose: () => void;
    onSuccess: () => void;
}

export default function CategoryManagerModal({ onClose, onSuccess }: CategoryManagerModalProps) {
    const [categories, setCategories] = useState<Category[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [newCategoryName, setNewCategoryName] = useState('');
    const [isCreating, setIsCreating] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editName, setEditName] = useState('');

    useEffect(() => {
        loadCategories();
    }, []);

    async function loadCategories() {
        try {
            setIsLoading(true);
            const data = await getCategories();
            setCategories(data);
        } catch (error) {
            console.error('Failed to load categories:', error);
        } finally {
            setIsLoading(false);
        }
    }

    async function handleCreate(e: React.FormEvent) {
        e.preventDefault();
        if (!newCategoryName.trim()) return;

        try {
            setIsCreating(true);
            await createCategory(newCategoryName);
            setNewCategoryName('');
            await loadCategories();
            onSuccess(); // To refresh dropdowns in parent if needed
        } catch (error) {
            console.error('Failed to create category:', error);
            alert('Failed to create category');
        } finally {
            setIsCreating(false);
        }
    }

    async function handleDelete(id: string) {
        if (!confirm('Are you sure? This will NOT delete products in this category, but they will become uncategorized.')) return;

        try {
            await deleteCategory(id);
            await loadCategories();
            onSuccess();
        } catch (error) {
            console.error('Failed to delete category:', error);
            alert('Failed to delete category');
        }
    }

    async function handleStartEdit(category: Category) {
        setEditingId(category.id);
        setEditName(category.name);
    }

    async function handleSaveEdit(id: string) {
        try {
            await updateCategory(id, { name: editName });
            setEditingId(null);
            await loadCategories();
            onSuccess();
        } catch (error) {
            console.error('Update failed', error);
            alert('Update failed');
        }
    }

    return (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
            <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-slate-800 flex flex-col max-h-[80vh]">
                <div className="p-4 border-b border-slate-800 flex items-center justify-between shadow-sm bg-slate-900/50 rounded-t-2xl">
                    <h2 className="text-xl font-bold text-white">Manage Categories</h2>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                    >
                        ✕
                    </button>
                </div>

                <div className="p-4 overflow-y-auto custom-scrollbar flex-1 space-y-6">
                    {/* Create New */}
                    <form onSubmit={handleCreate} className="flex gap-2">
                        <input
                            type="text"
                            placeholder="New Category Name"
                            value={newCategoryName}
                            onChange={(e) => setNewCategoryName(e.target.value)}
                            className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <button
                            type="submit"
                            disabled={isCreating || !newCategoryName.trim()}
                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg font-medium"
                        >
                            Add
                        </button>
                    </form>

                    {/* List */}
                    <div className="space-y-2">
                        {isLoading ? (
                            <div className="text-center text-slate-500 py-4">Loading...</div>
                        ) : categories.length === 0 ? (
                            <div className="text-center text-slate-500 py-4">No categories yet.</div>
                        ) : (
                            categories.map(cat => (
                                <div key={cat.id} className="flex items-center gap-2 bg-slate-800/50 p-3 rounded-lg border border-slate-800 group hover:border-slate-700 transition-colors">
                                    {editingId === cat.id ? (
                                        <>
                                            <input
                                                autoFocus
                                                type="text"
                                                value={editName}
                                                onChange={(e) => setEditName(e.target.value)}
                                                className="flex-1 bg-slate-900 border border-indigo-500 rounded px-2 py-1 text-white text-sm"
                                            />
                                            <button
                                                onClick={() => handleSaveEdit(cat.id)}
                                                className="text-emerald-400 hover:text-emerald-300 text-sm px-2"
                                            >
                                                Save
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <span className="flex-1 text-slate-200 font-medium">{cat.name}</span>
                                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button
                                                    onClick={() => handleStartEdit(cat)}
                                                    className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700 rounded"
                                                    title="Rename"
                                                >
                                                    ✎
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(cat.id)}
                                                    className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded"
                                                    title="Delete"
                                                >
                                                    🗑
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
