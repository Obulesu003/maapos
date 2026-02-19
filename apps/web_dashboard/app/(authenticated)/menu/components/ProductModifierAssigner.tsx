'use client';

import { useState, useEffect, useMemo } from 'react';
import * as api from '../../../lib/api';
import { Product, Category, ModifierGroup } from '../../../lib/api';
import { useToastActions } from '../../../lib/toast-context';

interface ProductModifierAssignerProps {
  group: ModifierGroup;
  onClose: () => void;
}

export function ProductModifierAssigner({ group, onClose }: ProductModifierAssignerProps) {
  const { error: showError } = useToastActions();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [linkedIds, setLinkedIds] = useState<Set<string>>(new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [prods, cats, linked] = await Promise.all([
        api.getProducts(),
        api.getCategories(),
        api.getLinkedProductIds(group.id),
      ]);
      setProducts(prods);
      setCategories(cats);
      const linkSet = new Set(linked);
      setLinkedIds(linkSet);
      setSelectedIds(new Set(linkSet));
    } catch (err) {
      console.error('Failed to load products', err);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleProduct = (productId: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(productId)) {
        next.delete(productId);
      } else {
        next.add(productId);
      }
      return next;
    });
  };

  const filteredProducts = useMemo(() => {
    if (!searchQuery.trim()) return products;
    const q = searchQuery.toLowerCase();
    return products.filter(p => p.name.toLowerCase().includes(q));
  }, [products, searchQuery]);

  const productsByCategory = useMemo(() => {
    const map = new Map<string, { category: Category | null; products: Product[] }>();

    // Group products by category
    for (const p of filteredProducts) {
      const catId = p.categoryId || '__uncategorized';
      if (!map.has(catId)) {
        const cat = categories.find(c => c.id === catId) || null;
        map.set(catId, { category: cat, products: [] });
      }
      map.get(catId)!.products.push(p);
    }

    return Array.from(map.values()).sort((a, b) => {
      const nameA = a.category?.name || 'Uncategorized';
      const nameB = b.category?.name || 'Uncategorized';
      return nameA.localeCompare(nameB);
    });
  }, [filteredProducts, categories]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // Determine what to link and unlink
      const toLink = Array.from(selectedIds).filter(id => !linkedIds.has(id));
      const toUnlink = Array.from(linkedIds).filter(id => !selectedIds.has(id));

      // Bulk link new ones
      if (toLink.length > 0) {
        await api.bulkLinkModifier(group.id, toLink);
      }

      // Unlink removed ones (one by one since no bulk-unlink endpoint)
      for (const productId of toUnlink) {
        await api.unlinkModifier(productId, group.id);
      }

      onClose();
    } catch (err) {
      showError('Failed to save product assignments');
    } finally {
      setIsSaving(false);
    }
  };

  const hasChanges = useMemo(() => {
    if (selectedIds.size !== linkedIds.size) return true;
    for (const id of selectedIds) {
      if (!linkedIds.has(id)) return true;
    }
    return false;
  }, [selectedIds, linkedIds]);

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-slate-900 border border-white/5 rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="p-5 border-b border-white/5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">Assign Products</h2>
            <p className="text-sm text-slate-400 mt-0.5">
              Link "{group.name}" to products
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl leading-none">&times;</button>
        </div>

        {/* Search */}
        <div className="px-5 py-3 border-b border-white/5">
          <input
            type="text"
            placeholder="Search products..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors placeholder-slate-500"
          />
          <div className="flex justify-between mt-2 text-xs text-slate-500">
            <span>{selectedIds.size} selected</span>
            <span>{filteredProducts.length} products</span>
          </div>
        </div>

        {/* Product list */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {isLoading ? (
            <div className="text-center py-8 text-slate-400">Loading products...</div>
          ) : productsByCategory.length === 0 ? (
            <div className="text-center py-8 text-slate-500">No products found</div>
          ) : (
            productsByCategory.map(({ category, products: catProducts }) => (
              <div key={category?.id || '__uncategorized'}>
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  {category?.name || 'Uncategorized'} ({catProducts.length})
                </h4>
                <div className="space-y-1">
                  {catProducts.map(product => {
                    const checked = selectedIds.has(product.id);
                    return (
                      <label
                        key={product.id}
                        className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                          checked
                            ? 'bg-indigo-600/10 border border-indigo-500/20'
                            : 'hover:bg-slate-800/50 border border-transparent'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleProduct(product.id)}
                          className="w-4 h-4 rounded border-slate-600 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-0 bg-slate-800"
                        />
                        <div className="flex-1 min-w-0">
                          <span className="text-sm text-white truncate block">{product.name}</span>
                        </div>
                        <span className="text-xs text-slate-500 shrink-0">
                          ₹{product.price}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-white/5 flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 text-slate-400 hover:text-white text-sm transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving || !hasChanges}
            className="px-5 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-500 disabled:opacity-50 transition-colors font-medium"
          >
            {isSaving ? 'Saving...' : 'Save Assignments'}
          </button>
        </div>
      </div>
    </div>
  );
}
