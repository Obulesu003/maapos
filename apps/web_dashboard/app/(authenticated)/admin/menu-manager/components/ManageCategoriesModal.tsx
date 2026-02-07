import { useState, useEffect } from 'react';
import { getCategories, createCategory, updateCategory, deleteCategory, Category } from '../../../../lib/api';
import { useToast } from '../../../../lib/toast-context';
import { useConfirm } from '../../../../lib/confirm-context';

interface ManageCategoriesModalProps {
    onClose: () => void;
    onSuccess: () => void;
}

export default function ManageCategoriesModal({ onClose, onSuccess }: ManageCategoriesModalProps) {
    const { showToast } = useToast();
    const { confirm: confirmAction } = useConfirm();
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [newName, setNewName] = useState('');
    const [addName, setAddName] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        loadCategories();
    }, []);

    async function loadCategories() {
        try {
            setLoading(true);
            const data = await getCategories();
            setCategories(data);
        } catch (err) {
            console.error(err);
            showToast('error', 'Failed to load categories');
        } finally {
            setLoading(false);
        }
    }

    async function handleAdd(e: React.FormEvent) {
        e.preventDefault();
        if (!addName.trim()) return;
        setIsSubmitting(true);
        try {
            await createCategory(addName);
            setAddName('');
            showToast('success', 'Category added');
            loadCategories();
            onSuccess();
        } catch (err) {
            showToast('error', 'Failed to add category');
        } finally {
            setIsSubmitting(false);
        }
    }

    async function handleUpdate(id: string) {
        if (!newName.trim()) return;
        try {
            await updateCategory(id, { name: newName });
            setEditingId(null);
            setNewName('');
            showToast('success', 'Category renamed');
            loadCategories();
            onSuccess();
        } catch (err) {
            showToast('error', 'Failed to rename category');
        }
    }

    async function handleDelete(id: string) {
        const confirmed = await confirmAction({
            title: 'Delete Category',
            message: 'Products in this category will become Uncategorized. Continue?',
            confirmText: 'Delete',
            type: 'danger'
        });

        if (!confirmed) return;

        try {
            await deleteCategory(id);
            showToast('success', 'Category deleted');
            loadCategories();
            onSuccess();
        } catch (err) {
            showToast('error', 'Failed to delete category');
        }
    }

    return (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md flex flex-col max-h-[80vh] shadow-2xl">
                <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-800/50 rounded-t-2xl">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <span>🏷️</span> Manage Categories
                    </h2>
                    <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors text-2xl leading-none">&times;</button>
                </div>

                <div className="p-4 border-b border-slate-800 bg-slate-900">
                    <form onSubmit={handleAdd} className="flex gap-2">
                        <input
                            type="text"
                            value={addName}
                            onChange={e => setAddName(e.target.value)}
                            placeholder="New Category Name..."
                            className="flex-1 bg-slate-800 text-white rounded-lg px-4 py-2 border border-slate-700 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all placeholder:text-slate-500"
                        />
                        <button
                            type="submit"
                            disabled={isSubmitting || !addName.trim()}
                            className="px-4 py-2 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/20 transition-all"
                        >
                            Add
                        </button>
                    </form>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                    {loading ? (
                        <div className="flex justify-center py-8">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
                        </div>
                    ) : categories.length === 0 ? (
                        <div className="text-center text-slate-500 py-8">No categories found.</div>
                    ) : (
                        categories.map(cat => (
                            <div key={cat.id} className="flex items-center justify-between bg-slate-800/40 p-3 rounded-lg group hover:bg-slate-800/80 transition-colors border border-transparent hover:border-slate-700">
                                {editingId === cat.id ? (
                                    <div className="flex-1 flex gap-2 items-center">
                                        <input
                                            type="text"
                                            value={newName}
                                            onChange={e => setNewName(e.target.value)}
                                            className="flex-1 bg-slate-900 text-white rounded-lg px-3 py-1.5 border border-indigo-500 outline-none"
                                            autoFocus
                                            onKeyDown={e => {
                                                if (e.key === 'Enter') handleUpdate(cat.id);
                                                if (e.key === 'Escape') setEditingId(null);
                                            }}
                                        />
                                        <button
                                            onClick={() => handleUpdate(cat.id)}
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
                                    <>
                                        <span className="text-white font-medium px-2">{cat.name}</span>
                                        <div className="flex gap-2">
                                            {/* Removed opacity-0 to make actions always visible on mobile/touch and more discoverable */}
                                            <button
                                                onClick={() => { setEditingId(cat.id); setNewName(cat.name); }}
                                                className="p-2 hover:bg-indigo-500/10 rounded-lg text-indigo-400 transition-colors"
                                                title="Rename"
                                            >
                                                ✎
                                            </button>
                                            <button
                                                onClick={() => handleDelete(cat.id)}
                                                className="p-2 hover:bg-red-500/10 rounded-lg text-red-400 transition-colors"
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

                <div className="p-4 border-t border-slate-800 bg-slate-900 rounded-b-2xl">
                    <button onClick={onClose} className="w-full py-2.5 bg-slate-800 text-white font-medium rounded-lg hover:bg-slate-700 transition-colors border border-slate-700">
                        Check Items
                    </button>
                </div>
            </div>
        </div>
    );
}
