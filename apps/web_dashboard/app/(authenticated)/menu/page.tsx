'use client';

import { useState, useMemo, useEffect } from 'react';
import { GlassCard } from '../../components/ui/GlassCard';
import { ProductCard } from '../../components/cards/ProductCard';
import { MenuGridSkeleton } from '../../components/ui/Skeleton';
import * as api from '../../lib/api';
import { Category, Product } from '../../lib/api';
import { useToastActions } from '../../lib/toast-context';
import { useConfirm } from '../../lib/confirm-context';

// Imported Modals
import { AddProductModal } from './AddProductModal';
import { ModifierGroupModal } from './ModifierGroupModal';
import { ImportInventoryModal } from './ImportInventoryModal';
import { CategoryManagerModal } from './CategoryManagerModal';
import { BulkImportModal } from './BulkImportModal';
import { ModifierGroupsManager } from './components/ModifierGroupsManager';

export default function MenuPage() {
  const { success, error: showError } = useToastActions();
  const { confirm } = useConfirm();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [activeTab, setActiveTab] = useState<'menu' | 'addons'>('menu');

  // Bulk Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Modal State
  const [showAddModal, setShowAddModal] = useState(false); // Product Modal
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [showCategoryModal, setShowCategoryModal] = useState(false); // Add Category
  const [showCategoryManager, setShowCategoryManager] = useState(false); // Manage Categories
  const [showModifierModal, setShowModifierModal] = useState(false); // Modifiers
  const [showImportModal, setShowImportModal] = useState(false); // Inventory Import
  const [showBulkImportModal, setShowBulkImportModal] = useState(false); // File Import

  // Fetch data from API
  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [productsData, categoriesData] = await Promise.all([
        api.getProducts(),
        api.getCategories()
      ]);

      // Enrich products with category names
      const enrichedProducts = productsData.map(p => ({
        ...p,
        categoryName: categoriesData.find(c => c.id === p.categoryId)?.name || 'Uncategorized'
      }));

      setProducts(enrichedProducts);
      setCategories(categoriesData);
    } catch (err) {
      console.error('Failed to load menu data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Filter Logic
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchesCategory = selectedCategory === 'all' || p.categoryId === selectedCategory;
      const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  const toggleAvailability = async (productId: string) => {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    // Optimistic update
    setProducts(prev => prev.map(p =>
      p.id === productId ? { ...p, isAvailable: !p.isAvailable } : p
    ));

    try {
      await api.updateProduct(productId, { isAvailable: !product.isAvailable });
    } catch (err) {
      console.error("Failed to update availability", err);
      // Revert
      setProducts(prev => prev.map(p =>
        p.id === productId ? { ...p, isAvailable: product.isAvailable } : p
      ));
    }
  };

  const handleEditProduct = (product: Product) => {
    setEditingProduct(product);
    setShowAddModal(true);
  };

  const handleSaveProduct = async (formData: FormData) => {
    try {
      if (editingProduct) {
        await api.updateProduct(editingProduct.id, formData);
      } else {
        await api.createProduct(formData);
      }
      fetchData();
      setShowAddModal(false);
      setEditingProduct(null);
      success(editingProduct ? 'Product updated' : 'Product created');
    } catch (err: any) {
      console.error("Failed to save product", err);
      showError("Failed to save product: " + (err.message || 'Unknown error'));
    }
  };

  const handleCreateCategory = async (name: string) => {
    try {
      await api.createCategory(name);
      fetchData();
      setShowCategoryModal(false);
      success('Category created');
    } catch (err: any) {
      showError('Failed to create category: ' + (err.message || 'Unknown error'));
    }
  };

  const handleBulkDelete = async () => {
    const deleteCount = selectedIds.size;
    if (!await confirm({
      title: 'Delete Items',
      message: `Delete ${deleteCount} items? This cannot be undone.`,
      confirmText: 'Delete All',
      type: 'danger'
    })) return;
    try {
      const idsToDelete = Array.from(selectedIds);
      await Promise.all(idsToDelete.map(id => api.deleteProduct(id)));
      // Optimistically remove from UI
      setProducts(prev => prev.filter(p => !idsToDelete.includes(p.id)));
      setSelectedIds(new Set());
      success(`${deleteCount} items deleted`);
    } catch (err: any) {
      showError('Failed to delete items: ' + (err.message || 'Unknown error'));
      fetchData();
    }
  };

  const handleBulkStatus = async (status: boolean) => {
    if (selectedIds.size === 0) return;
    try {
      const idsToUpdate = Array.from(selectedIds);
      await api.bulkUpdateProductStatus(idsToUpdate, status);
      // Optimistically update UI
      setProducts(prev => prev.map(p => idsToUpdate.includes(p.id) ? { ...p, isAvailable: status } : p));
      setSelectedIds(new Set());
      success(`${idsToUpdate.length} items ${status ? 'enabled' : 'disabled'}`);
    } catch (err) {
      showError('Failed to update status');
      fetchData();
    }
  };

  const handleMagicFix = async () => {
    if (!await confirm({
      title: 'Auto-Fix Images',
      message: 'This will automatically find and set high-quality images for all your cigarettes. Continue?',
      confirmText: 'Fix Images',
      type: 'info'
    })) return;
    try {
      setIsLoading(true);
      const res = await api.bulkFixItemImages();
      success(`Fixed ${res.fixedCount} images, cleaned up ${res.cleanedCount} duplicates`);
    } catch (err) {
      showError('Magic fix failed. Please try again.');
    } finally {
      setIsLoading(false);
      fetchData();
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Header & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white mb-2">Menu Management</h1>
          <p className="text-slate-400 text-sm">Manage your catalog, prices, and availability.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {selectedIds.size > 0 ? (
            <div className="flex gap-2 animate-fadeIn bg-slate-800 p-1 rounded-xl border border-slate-700">
              <button onClick={() => handleBulkStatus(true)} className="px-3 py-1.5 bg-green-600/20 text-green-400 text-sm rounded-lg hover:bg-green-600/30 transition-colors">Enable</button>
              <button onClick={() => handleBulkStatus(false)} className="px-3 py-1.5 bg-yellow-600/20 text-yellow-400 text-sm rounded-lg hover:bg-yellow-600/30 transition-colors">Disable</button>
              <button onClick={handleBulkDelete} className="px-3 py-1.5 bg-red-600/20 text-red-400 text-sm rounded-lg hover:bg-red-600/30 transition-colors flex items-center gap-1">
                <span>🗑️</span> ({selectedIds.size})
              </button>
            </div>
          ) : (
            <>
              <button onClick={() => setShowImportModal(true)} className="px-3 py-2 bg-indigo-900/40 text-indigo-300 border border-indigo-500/30 rounded-xl hover:bg-indigo-900/60 focus:outline-none text-sm flex items-center gap-2 transition-all">
                ⬇️ Stock
              </button>
              <button onClick={() => setShowBulkImportModal(true)} className="px-3 py-2 bg-emerald-900/40 text-emerald-300 border border-emerald-500/30 rounded-xl hover:bg-emerald-900/60 focus:outline-none text-sm flex items-center gap-2 transition-all">
                📄 Import
              </button>
              <button
                onClick={handleMagicFix}
                className="px-3 py-2 bg-amber-900/40 text-amber-300 border border-amber-500/30 rounded-xl hover:bg-amber-900/60 focus:outline-none text-sm flex items-center gap-2 transition-all shadow-lg shadow-amber-900/20"
                title="Auto-fix missing cigarette images"
              >
                ✨ Image Fix
              </button>
              <button onClick={() => setShowModifierModal(true)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl hover:bg-slate-700 hover:text-white transition-colors text-sm">
                ⚙️ Modifiers
              </button>
              <button onClick={() => setShowCategoryManager(true)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl hover:bg-slate-700 hover:text-white transition-colors text-sm">
                📂 Cats
              </button>
            </>
          )}

          <div className="h-8 w-px bg-slate-700 mx-1 hidden lg:block"></div>

          {/* Regular Actions */}
          <button className="hidden px-4 py-2 bg-slate-800 text-slate-300 rounded-xl hover:bg-slate-700 hover:text-white transition-colors">
            Export
          </button>
          <button onClick={() => setShowCategoryModal(true)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl hover:bg-slate-700 hover:text-white transition-colors">
            + Category
          </button>
          <button
            onClick={() => { setEditingProduct(null); setShowAddModal(true); }}
            className="px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-600/20 font-medium"
          >
            + Add New Item
          </button>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex gap-1 bg-slate-800/50 p-1 rounded-xl border border-white/5 w-fit">
        <button
          onClick={() => setActiveTab('menu')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'menu'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
          }`}
        >
          Menu Items
        </button>
        <button
          onClick={() => setActiveTab('addons')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'addons'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
          }`}
        >
          Add-ons
        </button>
      </div>

      {activeTab === 'addons' ? (
        <ModifierGroupsManager />
      ) : (
      <>
      {/* Controls Bar */}
      <GlassCard className="flex flex-col md:flex-row gap-4 justify-between items-center sticky top-4 z-10 backdrop-blur-xl">
        {/* Search */}
        <div className="relative w-full md:w-64">
          <span className="absolute left-3 top-2.5 text-slate-500">🔍</span>
          <input
            type="text"
            placeholder="Search items..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-950/50 border border-slate-700 rounded-lg pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors"
          />
        </div>

        {/* Categories */}
        <div className="flex gap-2 overflow-x-auto w-full md:w-auto pb-2 md:pb-0 no-scrollbar">
          <CategoryPill
            label="All"
            active={selectedCategory === 'all'}
            onClick={() => setSelectedCategory('all')}
          />
          {categories.filter(c => c.isActive !== false).map(cat => (
            <CategoryPill
              key={cat.id}
              label={cat.name}
              active={selectedCategory === cat.id}
              onClick={() => setSelectedCategory(cat.id)}
            />
          ))}
        </div>

        {/* View Toggle */}
        <div className="hidden md:flex bg-slate-950/50 rounded-lg p-1 border border-slate-800">
          <button
            onClick={() => setViewMode('grid')}
            className={`p-1.5 rounded ${viewMode === 'grid' ? 'bg-slate-700 text-white' : 'text-slate-500 hover:text-slate-300'}`}
          >
            🪟
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`p-1.5 rounded ${viewMode === 'list' ? 'bg-slate-700 text-white' : 'text-slate-500 hover:text-slate-300'}`}
          >
            📑
          </button>
        </div>
      </GlassCard>

      {/* Grid Content */}
      {isLoading ? (
        <MenuGridSkeleton />
      ) : filteredProducts.length > 0 ? (
        <div className={`grid gap-6 ${viewMode === 'grid'
          ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
          : 'grid-cols-1'
          }`}>
          {filteredProducts.map(product => (
            <ProductCard
              key={product.id}
              product={product}
              categoryName={product.categoryName || 'Uncategorized'} // Use pre-enriched name
              onToggle={() => toggleAvailability(product.id)}
              onEdit={() => handleEditProduct(product)}
              selected={selectedIds.has(product.id)}
              onSelect={() => {
                const newSet = new Set(selectedIds);
                if (newSet.has(product.id)) newSet.delete(product.id);
                else newSet.add(product.id);
                setSelectedIds(newSet);
              }}
            />
          ))}
        </div>
      ) : (
        /* Empty State */
        <div className="text-center py-20 opacity-50">
          <div className="text-6xl mb-4">🥗</div>
          <h3 className="text-xl font-medium text-white">No items found</h3>
          <p className="text-slate-400">Try adjusting your search or category filter.</p>
        </div>
      )}
      </>
      )}

      {/* MODALS */}
      {showAddModal && (
        <AddProductModal
          product={editingProduct}
          categories={categories}
          onClose={() => { setShowAddModal(false); setEditingProduct(null); }}
          onSave={handleSaveProduct}
        />
      )}

      {showCategoryModal && (
        <AddCategoryModal
          onClose={() => setShowCategoryModal(false)}
          onSave={handleCreateCategory}
        />
      )}

      {showModifierModal && (
        <ModifierGroupModal onClose={() => setShowModifierModal(false)} />
      )}

      {showImportModal && (
        <ImportInventoryModal
          categories={categories}
          existingProductNames={new Set(products.map(p => p.name))}
          onClose={() => setShowImportModal(false)}
          onImportComplete={fetchData}
        />
      )}

      {showBulkImportModal && (
        <BulkImportModal
          categories={categories}
          onClose={() => setShowBulkImportModal(false)}
          onImportComplete={fetchData}
        />
      )}

      {showCategoryManager && (
        <CategoryManagerModal
          categories={categories}
          onClose={() => setShowCategoryManager(false)}
          onUpdate={fetchData}
        />
      )}

    </div>
  );
}

function AddCategoryModal({ onClose, onSave }: any) {
  const [name, setName] = useState('');
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-sm shadow-2xl p-6">
        <h2 className="text-xl font-bold text-white mb-4">Add Category</h2>
        <input autoFocus type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Category Name" className="w-full bg-slate-800 text-white rounded-lg px-3 py-2 border border-slate-700 mb-4 focus:border-indigo-500" />
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="text-slate-400 hover:text-white">Cancel</button>
          <button onClick={() => onSave(name)} disabled={!name} className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50">Create</button>
        </div>
      </div>
    </div>
  );
}

function CategoryPill({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all duration-200 border ${active
        ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
        : 'bg-transparent text-slate-400 border-transparent hover:bg-slate-800'
        }`}
    >
      {label}
    </button>
  );
}
