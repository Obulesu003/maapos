import { useState } from 'react';
import * as api from '../../lib/api';
import { Category, deleteCategory, updateCategory } from '../../lib/api'; // Added updateCategory to imports explicitly if needed, or stick to api.updateCategory
import { useToast } from '../../lib/toast-context';
import { useConfirm } from '../../lib/confirm-context';

interface CategoryManagerModalProps {
    categories: Category[];
    onClose: () => void;
    onUpdate: () => void;
}

export function CategoryManagerModal({ categories: initialCategories, onClose, onUpdate }: CategoryManagerModalProps) {
    const { showToast } = useToast();
    const { confirm: confirmAction } = useConfirm();

    // Local state for optimistic UI updates
    const [categories, setCategories] = useState(initialCategories);
    const [loading, setLoading] = useState<string | null>(null);

    // Edit State
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editName, setEditName] = useState('');

    const handleToggle = async (cat: Category) => {
        setLoading(cat.id);
        const newStatus = !cat.isActive;

        // Optimistic update
        setCategories(categories.map(c => c.id === cat.id ? { ...c, isActive: newStatus } : c));

        try {
            await api.updateCategory(cat.id, { isActive: newStatus });
            onUpdate();
            showToast('success', `Category ${newStatus ? 'activated' : 'deactivated'}`);
        } catch (err) {
            showToast('error', 'Failed to update status');
            // Revert
            setCategories(categories.map(c => c.id === cat.id ? { ...c, isActive: !cat.isActive } : c));
        } finally {
            setLoading(null);
        }
    };

    const handleDelete = async (id: string) => {
        const confirmed = await confirmAction({
            title: 'Delete Category',
            message: 'Are you sure? Products in this category will become Uncategorized.',
            confirmText: 'Delete',
            type: 'danger'
        });

        if (!confirmed) return;

        try {
            await deleteCategory(id);
            setCategories(categories.filter(c => c.id !== id));
            onUpdate();
            showToast('success', 'Category deleted');
        } catch (err) {
            console.error(err);
            showToast('error', 'Failed to delete category');
        }
    };

    const handleStartEdit = (cat: Category) => {
        setEditingId(cat.id);
        setEditName(cat.name);
    };

    const handleSaveEdit = async (id: string) => {
        if (!editName.trim()) return;
        try {
            await api.updateCategory(id, { name: editName });
            setCategories(categories.map(c => c.id === id ? { ...c, name: editName } : c));
            setEditingId(null);
            onUpdate();
            showToast('success', 'Category renamed');
        } catch (error) {
            console.error('Update failed', error);
            showToast('error', 'Failed to rename category');
        }
    };

    const handleMove = async (index: number, direction: 'up' | 'down') => {
        const newCats = [...categories];
        const targetIndex = direction === 'up' ? index - 1 : index + 1;

        if (targetIndex < 0 || targetIndex >= newCats.length) return;

        const catA = newCats[index];
        const catB = newCats[targetIndex];

        // Swap in UI
        newCats[index] = catB;
        newCats[targetIndex] = catA;
        setCategories(newCats);

        try {
            const orderA = catB.sortOrder ?? index;
            const orderB = catA.sortOrder ?? targetIndex;

            // Silent update usually fine for reordering, or toast if desired
            await Promise.all([
                api.updateCategory(catA.id, { sortOrder: orderB }), // Give A the target slot
                api.updateCategory(catB.id, { sortOrder: orderA })  // Give B the current slot
            ]);
            onUpdate();
        } catch (err) {
            console.error('Failed to reorder');
            showToast('error', 'Failed to reorder items');
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md shadow-2xl flex flex-col max-h-[80vh]">
                <div className="p-6 border-b border-slate-700 flex justify-between items-center bg-slate-800/50 rounded-t-2xl">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <span>🏷️</span> Manage Categories
                    </h2>
                    <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl leading-none">&times;</button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                    {categories.map((cat, idx) => (
                        <div key={cat.id} className={`p-3 rounded-lg border flex items-center justify-between transition-colors ${cat.isActive ? 'bg-slate-800 border-slate-700' : 'bg-slate-800/50 border-slate-800 text-slate-500'}`}>

                            {editingId === cat.id ? (
                                // Edit Mode
                                <div className="flex-1 flex gap-2 items-center">
                                    <input
                                        autoFocus
                                        type="text"
                                        value={editName}
                                        onChange={(e) => setEditName(e.target.value)}
                                        className="flex-1 bg-slate-900 text-white rounded-lg px-3 py-1.5 border border-indigo-500 outline-none"
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') handleSaveEdit(cat.id);
                                            if (e.key === 'Escape') setEditingId(null);
                                        }}
                                    />
                                    <button
                                        onClick={() => handleSaveEdit(cat.id)}
                                        className="p-1.5 bg-green-500/10 text-green-400 rounded-lg hover:bg-green-500/20 transition-colors"
                                        title="Save"
                                    >
                                        ✓
                                    </button>
                                    <button
                                        onClick={() => setEditingId(null)}
                                        className="p-1.5 bg-slate-700 text-slate-400 rounded-lg hover:bg-slate-600 transition-colors"
                                        title="Cancel"
                                    >
                                        ✕
                                    </button>
                                </div>
                            ) : (
                                // View Mode
                                <>
                                    <div className="flex items-center gap-3">
                                        <div className="flex flex-col gap-1">
                                            <button
                                                onClick={() => handleMove(idx, 'up')}
                                                disabled={idx === 0}
                                                className="text-slate-600 hover:text-indigo-400 disabled:opacity-30 text-xs font-bold px-1"
                                            >▲</button>
                                            <button
                                                onClick={() => handleMove(idx, 'down')}
                                                disabled={idx === categories.length - 1}
                                                className="text-slate-600 hover:text-indigo-400 disabled:opacity-30 text-xs font-bold px-1"
                                            >▼</button>
                                        </div>
                                        <span className={`font-medium ${!cat.isActive && 'line-through decoration-slate-600'}`}>
                                            {cat.name}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-3">
                                        <label className="relative inline-flex items-center cursor-pointer" title="Toggle Active Status">
                                            <input type="checkbox" className="sr-only peer" checked={cat.isActive ?? true} onChange={() => handleToggle(cat)} />
                                            <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                                        </label>

                                        <button
                                            onClick={() => handleStartEdit(cat)}
                                            className="p-1.5 text-slate-400 hover:text-indigo-400 hover:bg-indigo-500/10 rounded transition-colors"
                                            title="Rename Category"
                                        >
                                            ✎
                                        </button>

                                        <button
                                            onClick={() => handleDelete(cat.id)}
                                            className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
                                            title="Delete Category"
                                        >
                                            🗑
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    ))}
                </div>

                <div className="p-4 border-t border-slate-700 text-center text-xs text-slate-500 bg-slate-900 rounded-b-2xl">
                    Reorder items or toggle visibility. Changes save automatically.
                </div>
            </div>
        </div>
    );
}
