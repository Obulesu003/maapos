'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { getProducts, updateProduct, deleteProduct, Product } from '../../../lib/api';
import { useConfirm } from '../../../lib/confirm-context';
import { Pagination } from '../../../components/Pagination';
import ProductModal from './components/ProductModal';
import ImportStockModal from './components/ImportStockModal';
import ManageCategoriesModal from './components/ManageCategoriesModal';

const PAGE_SIZE = 30;

export default function MenuManagerPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [productPage, setProductPage] = useState(1);
  const { confirm } = useConfirm();

  useEffect(() => {
    loadProducts();
  }, []);

  async function loadProducts() {
    try {
      setIsLoading(true);
      const data = await getProducts();
      setProducts(data);
    } catch (error) {
      console.error('Failed to load products:', error);
    } finally {
      setIsLoading(false);
    }
  }

  // Reset to page 1 when filters change
  useEffect(() => {
    setProductPage(1);
  }, [searchQuery, selectedCategory]);

  const categories = [...new Set(products.map(p => p.categoryName).filter(Boolean))];

  const filteredProducts = products.filter(p => {
    const matchesSearch = !searchQuery ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !selectedCategory || p.categoryName === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const totalProductPages = Math.ceil(filteredProducts.length / PAGE_SIZE);
  const pagedProducts = filteredProducts.slice(
    (productPage - 1) * PAGE_SIZE,
    productPage * PAGE_SIZE,
  );

  async function handleToggleAvailability(product: Product) {
    // Optimistic Update
    const originalProducts = [...products];
    setProducts(products.map(p =>
      p.id === product.id ? { ...p, isAvailable: !p.isAvailable } : p
    ));

    try {
      const formData = new FormData();
      formData.append('isAvailable', String(!product.isAvailable));
      await updateProduct(product.id, formData);
    } catch (error) {
      console.error('Failed to toggle availability:', error);
      // Revert if failed
      setProducts(originalProducts);
      alert('Failed to update status');
    }
  }

  async function handleDelete(id: string) {
    const confirmed = await confirm({
      title: 'Delete Item',
      message: 'Are you sure you want to delete this item?',
      confirmText: 'Delete',
      type: 'danger',
    });
    if (!confirmed) return;

    setIsDeleting(id);
    try {
      await deleteProduct(id);
      setProducts(products.filter(p => p.id !== id));
    } catch (error) {
      console.error('Failed to delete product:', error);
      alert('Failed to delete product');
    } finally {
      setIsDeleting(null);
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  return (
    <div className="p-6 min-h-screen bg-slate-950">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Menu Manager</h1>
          <p className="text-slate-400 mt-1">{products.length} menu items</p>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="px-4 py-2 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500 shadow-lg shadow-indigo-600/20 transition-all flex items-center gap-2"
        >
          <span className="text-xl">+</span> Add Item
        </button>
        <button
          onClick={() => setShowImportModal(true)}
          className="ml-3 px-4 py-2 bg-slate-700/50 border border-slate-600 rounded-lg text-white font-medium hover:bg-slate-700 transition-all flex items-center gap-2"
        >
          <span>📦</span> Import from Stock
        </button>
        <button
          onClick={() => setShowCategoryModal(true)}
          className="ml-3 px-4 py-2 bg-slate-700/50 border border-slate-600 rounded-lg text-white font-medium hover:bg-slate-700 transition-all flex items-center gap-2"
        >
          <span>🏷️</span> Cats
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-4 mb-6">
        <div className="flex-1 relative">
          <label htmlFor="menu-search" className="sr-only">Search menu items</label>
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true">🔍</span>
          <input
            id="menu-search"
            type="text"
            placeholder="Search menu items..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-10 pr-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
          />
        </div>
        <label htmlFor="menu-category-filter" className="sr-only">Filter by category</label>
        <select
          id="menu-category-filter"
          value={selectedCategory || ''}
          onChange={(e) => setSelectedCategory(e.target.value || null)}
          className="bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
        >
          <option value="">All Categories</option>
          {categories.map(cat => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
      </div>

      {/* Products Table */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        <table className="w-full">
          <thead className="bg-slate-800 border-b border-slate-700">
            <tr>
              <th className="text-left p-4 text-slate-400 font-medium w-[40%]">Item</th>
              <th className="text-left p-4 text-slate-400 font-medium">Category</th>
              <th className="text-left p-4 text-slate-400 font-medium">Price</th>
              <th className="text-left p-4 text-slate-400 font-medium">Station</th>
              <th className="text-left p-4 text-slate-400 font-medium">Status</th>
              <th className="text-left p-4 text-slate-400 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {pagedProducts.map(product => (
              <tr key={product.id} className="hover:bg-slate-800/50 transition-colors">
                <td className="p-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-slate-800 border border-slate-700 overflow-hidden flex-shrink-0 relative group">
                      {product.imageUrl ? (
                        <Image
                          src={product.imageUrl}
                          alt={product.name}
                          width={48}
                          height={48}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xl" aria-hidden="true">
                          {product.isVeg ? '🥬' : '🍖'}
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="font-medium text-white text-lg">{product.name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className={`w-2 h-2 rounded-full ${product.isVeg ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]'
                          }`} aria-hidden="true"></span>
                        <span className="text-xs text-slate-400">{product.isVeg ? 'Veg' : 'Non-Veg'}</span>
                      </div>
                    </div>
                  </div>
                </td>
                <td className="p-4">
                  <span className="px-3 py-1 bg-slate-800 rounded-full text-sm text-slate-300 border border-slate-700">
                    {product.categoryName || 'Uncategorized'}
                  </span>
                </td>
                <td className="p-4 text-white font-medium text-lg">₹{product.price}</td>
                <td className="p-4">
                  <span className={`px-2 py-1 rounded text-xs uppercase font-medium tracking-wide ${product.kitchenStation === 'hot' ? 'bg-orange-500/10 text-orange-400 border border-orange-500/20' :
                    product.kitchenStation === 'cold' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' :
                      product.kitchenStation === 'bar' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                        'bg-slate-600/10 text-slate-400 border border-slate-600/20'
                    }`}>
                    {product.kitchenStation}
                  </span>
                </td>
                <td className="p-4">
                  <button
                    onClick={() => handleToggleAvailability(product)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-all active:scale-95 ${product.isAvailable
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20'
                      : 'bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20'
                      }`}
                  >
                    {product.isAvailable ? 'In Stock' : 'Sold Out'}
                  </button>
                </td>
                <td className="p-4">
                  <div className="flex gap-2">
                    <button
                      onClick={() => setEditingProduct(product)}
                      className="p-2 bg-slate-800 hover:bg-indigo-600/20 hover:text-indigo-400 rounded-lg text-slate-400 transition-colors"
                      title="Edit"
                      aria-label={`Edit ${product.name}`}
                    >
                      ✎
                    </button>
                    <button
                      onClick={() => handleDelete(product.id)}
                      disabled={isDeleting === product.id}
                      className="p-2 bg-slate-800 hover:bg-red-600/20 hover:text-red-400 rounded-lg text-slate-400 transition-colors disabled:opacity-50"
                      title="Delete"
                      aria-label={`Delete ${product.name}`}
                    >
                      {isDeleting === product.id ? '...' : '🗑'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredProducts.length === 0 && (
          <div className="p-16 text-center">
            <div className="w-20 h-20 bg-slate-800/50 rounded-full flex items-center justify-center mx-auto mb-4 text-4xl">
              🍽️
            </div>
            <h3 className="text-xl font-bold text-white mb-2">No Items Found</h3>
            <p className="text-slate-400">Try adjusting your search or add a new item.</p>
          </div>
        )}
        <div className="px-4">
          <Pagination
            page={productPage}
            totalPages={totalProductPages}
            total={filteredProducts.length}
            pageSize={PAGE_SIZE}
            onPageChange={setProductPage}
          />
        </div>
      </div>

      {/* Add/Edit Modal */}
      {(showAddForm || editingProduct) && (
        <ProductModal
          product={editingProduct}
          onClose={() => {
            setShowAddForm(false);
            setEditingProduct(null);
          }}
          onSuccess={() => {
            loadProducts();
            setShowAddForm(false);
            setEditingProduct(null);
          }}
        />
      )}

      {showImportModal && (
        <ImportStockModal
          onClose={() => setShowImportModal(false)}
          onSuccess={() => {
            loadProducts();
            setShowImportModal(false);
          }}
        />
      )}

      {showCategoryModal && (
        <ManageCategoriesModal
          onClose={() => setShowCategoryModal(false)}
          onSuccess={() => {
            loadProducts(); // Reload to reflect renamed categories if needed
          }}
        />
      )}
    </div>
  );
}
