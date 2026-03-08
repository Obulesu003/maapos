'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import * as api from '../../lib/api';
import { StockItem, StockVariant, StockCategory, Page, WastageLog } from '../../lib/api';
import { Pagination } from '../../components/Pagination';
import { useToastActions } from '../../lib/toast-context';
import { useConfirm } from '../../lib/confirm-context';

// Fallback categories if API fails
const DEFAULT_CATEGORIES = ['Cigarettes', 'Cigars', 'Cigarillos', 'Coffee', 'Milkshakes', 'Rice', 'Snacks', 'Beverages', 'Vegetables', 'Raw Materials', 'Other'];

const INVOICE_BLACKLIST = [
  'fssai', 'invoice', 'gstin', 'order id', 'date', 'place of supply',
  'total', 'amount', 'rupees', 'pincode', 'handling charge', 'round off',
  'cess', 'cgst', 'sgst', 'page', 'signature', 'taxable', 'description', 'particulars',
  'items', 'mrp', 'discount', 'qty'
];

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  'Vegetables': ['onion', 'tomato', 'potato', 'chilli', 'lemon', 'ginger', 'garlic', 'coriander', 'mint', 'carrot', 'cabbage', 'cucumber', 'lettuce', 'beans', 'spinach', 'capsicum'],
  'Dairy': ['milk', 'curd', 'paneer', 'cheese', 'butter', 'ghee', 'cream', 'yogurt'],
  'Groceries': ['rice', 'dal', 'sugar', 'salt', 'oil', 'masala', 'spice', 'flour', 'atta', 'maida', 'pulses', 'sooji', 'besan'],
  'Beverages': ['tea', 'coffee', 'juice', 'soda', 'water', 'drink', 'coke', 'pepsi', 'sprite', 'beer'],
  'Meat': ['chicken', 'mutton', 'fish', 'egg', 'prawn', 'meat', 'beef', 'pork'],
  'Packaging': ['box', 'container', 'bag', 'cover', 'foil', 'packing'],
  'Snacks': ['maggie', 'maggi', 'noodle', 'pasta', 'macaroni', 'chips', 'biscuit', 'cookie', 'nut', 'snack', 'kurkure', 'lays'],
};

function guessCategory(name: string): string {
  const lowerName = name.toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some(k => lowerName.includes(k))) return category;
  }
  return 'Other';
}

import { PRODUCT_DATABASE } from '../../lib/product_db';

// Legacy support for older code sections using name
const PRODUCT_DATABASE_LEGACY = PRODUCT_DATABASE.map(p => ({
  ...p,
  name: p.brand // Map brand to name for suggestions
}));

export default function InventoryPage() {
  const { confirm } = useConfirm();
  const { success, error } = useToastActions();
  const [activeTab, setActiveTab] = useState<'stock' | 'ingredients' | 'history' | 'waste'>('stock');
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'low' | 'critical'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showRestockModal, setShowRestockModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showBillUploadModal, setShowBillUploadModal] = useState(false);
  const [showWasteModal, setShowWasteModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<StockItem | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [stockPage, setStockPage] = useState(1);

  useEffect(() => {
    fetchStockItems();
  }, []);

  const fetchStockItems = async () => {
    try {
      setLoading(true);
      const data = await api.getStockItems();
      setStockItems(data);
    } catch (err: any) {
      console.error('Failed to load stock items:', err);
      const msg = err?.message || '';
      if (msg.toLowerCase().includes('session expired') || msg.toLowerCase().includes('jwt')) {
        error('Session expired. Redirecting to login...');
        setTimeout(() => { window.location.href = '/login'; }, 1500);
      } else {
        error('Failed to load stock items');
      }
    } finally {
      setLoading(false);
    }
  };

  // Enhanced filtering with search
  const filteredItems = useMemo(() => {
    return stockItems.filter(item => {
      const matchesStatus = filter === 'all' || item.status === filter;
      const matchesCategory = categoryFilter === 'all' || item.category === categoryFilter;
      const matchesSearch = searchQuery === '' ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.sku && item.sku.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesStatus && matchesCategory && matchesSearch;
    });
  }, [stockItems, filter, categoryFilter, searchQuery]);

  const STOCK_PAGE_SIZE = 30;
  const totalStockPages = Math.ceil(filteredItems.length / STOCK_PAGE_SIZE);
  const pagedStockItems = filteredItems.slice(
    (stockPage - 1) * STOCK_PAGE_SIZE,
    stockPage * STOCK_PAGE_SIZE,
  );

  // Reset stock page when filters change
  useEffect(() => {
    setStockPage(1);
  }, [searchQuery, filter, categoryFilter]);

  const lowStockCount = stockItems.filter(i => i.status === 'low').length;
  const criticalCount = stockItems.filter(i => i.status === 'critical').length;

  const handleRestock = (item: StockItem) => {
    setSelectedItem(item);
    setShowRestockModal(true);
  };

  const handleEdit = (item: StockItem) => {
    setSelectedItem(item);
    setShowEditModal(true);
  };

  const handleDelete = async (item: StockItem) => {
    if (!await confirm({
      title: 'Delete Item',
      message: `Delete "${item.name}"? This cannot be undone.`,
      confirmText: 'Delete',
      type: 'danger'
    })) return;

    try {
      await api.deleteStockItem(item.id);
      // Optimistically remove from UI immediately
      setStockItems(prev => prev.filter(i => i.id !== item.id));
      setSelectedIds(prev => { const next = new Set(prev); next.delete(item.id); return next; });
      success('Item deleted successfully');
    } catch (err) {
      error('Failed to delete item');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    const deleteCount = selectedIds.size;
    if (!await confirm({
      title: 'Bulk Delete',
      message: `Delete ${deleteCount} items? This cannot be undone.`,
      confirmText: 'Delete All',
      type: 'danger'
    })) return;

    setLoading(true);
    try {
      const idsToDelete = Array.from(selectedIds);
      await Promise.all(idsToDelete.map(id => api.deleteStockItem(id)));
      // Optimistically remove from UI immediately
      setStockItems(prev => prev.filter(i => !idsToDelete.includes(i.id)));
      setSelectedIds(new Set());
      success(`${deleteCount} items deleted`);
    } catch (err) {
      console.error('Bulk delete failed:', err);
      error('Failed to delete some items');
      // Refetch to get accurate state after partial failure
      fetchStockItems();
    } finally {
      setLoading(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredItems.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredItems.map(i => i.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedIds(newSet);
  };

  const exportToCSV = () => {
    const headers = ['Name', 'Category', 'SKU', 'Stock', 'Unit', 'Cost', 'Price', 'Night %', 'Status'];
    const rows = stockItems.map(i => [
      i.name, i.category, i.sku || '', i.currentStock, i.unit,
      i.costPrice, i.sellPrice, i.nightSurchargePct, i.status
    ]);
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inventory-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  return (
    <div className="min-h-screen bg-slate-900 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold text-white">Inventory Management</h1>
            <p className="text-slate-400 mt-1">Manage stock, variants, and track inventory</p>
          </div>
          <div className="flex gap-3">
            {selectedIds.size > 0 && (
              <button
                onClick={handleBulkDelete}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center gap-2 animate-pulse"
              >
                🗑️ Delete ({selectedIds.size})
              </button>
            )}
            <a
              href="/recipes"
              className="px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 flex items-center gap-2"
            >
              🍔 Recipes
            </a>
            <button
              onClick={() => setShowBillUploadModal(true)}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-2"
            >
              📄 Upload Bill
            </button>
            <button
              onClick={() => setShowImportModal(true)}
              className="px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-600 flex items-center gap-2"
            >
              📥 Import CSV
            </button>
            <button
              onClick={exportToCSV}
              className="px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-600 flex items-center gap-2"
            >
              📤 Export
            </button>
            <button
              onClick={() => setShowWasteModal(true)}
              className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 flex items-center gap-2"
            >
              🗑️ Log Waste
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2"
            >
              <span>+</span> Add Stock Item
            </button>
          </div>
        </div>

        {/* Low Stock Alert Banner */}
        {criticalCount > 0 && (
          <div className="bg-red-500/20 border border-red-500/50 rounded-xl p-4 mb-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-2xl">⚠️</span>
              <div>
                <p className="text-red-400 font-semibold">{criticalCount} items critically low!</p>
                <p className="text-red-300 text-sm">These items need immediate restocking</p>
              </div>
            </div>
            <button
              onClick={() => setFilter('critical')}
              className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm"
            >
              View Critical Items
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-4 mb-6 border-b border-slate-700">
          <button
            onClick={() => setActiveTab('stock')}
            className={`pb-3 px-4 font-medium transition-colors ${activeTab === 'stock'
              ? 'text-indigo-400 border-b-2 border-indigo-400'
              : 'text-slate-400 hover:text-slate-300'
              }`}
          >
            📦 Stock Items
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`pb-3 px-4 font-medium transition-colors ${activeTab === 'history'
              ? 'text-indigo-400 border-b-2 border-indigo-400'
              : 'text-slate-400 hover:text-slate-300'
              }`}
          >
            📜 Stock History
          </button>
          <button
            onClick={() => setActiveTab('ingredients')}
            className={`pb-3 px-4 font-medium transition-colors ${activeTab === 'ingredients'
              ? 'text-indigo-400 border-b-2 border-indigo-400'
              : 'text-slate-400 hover:text-slate-300'
              }`}
          >
            🥬 Raw Ingredients
          </button>
          <button
            onClick={() => setActiveTab('waste')}
            className={`pb-3 px-4 font-medium transition-colors ${activeTab === 'waste'
              ? 'text-orange-400 border-b-2 border-orange-400'
              : 'text-slate-400 hover:text-slate-300'
              }`}
          >
            🗑️ Waste Log
          </button>
        </div>

        {activeTab === 'stock' && (
          <>
            {/* Search + Filters Row */}
            <div className="grid grid-cols-5 gap-4 mb-6">
              {/* Search */}
              <div className="col-span-2 relative">
                <span className="absolute left-3 top-3 text-slate-500">🔍</span>
                <input
                  type="text"
                  placeholder="Search by name or SKU..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl pl-10 pr-4 py-3 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <AlertCard
                title="Total"
                count={stockItems.length}
                color="blue"
                onClick={() => setFilter('all')}
                active={filter === 'all'}
              />
              <AlertCard
                title="Low"
                count={lowStockCount}
                color="amber"
                onClick={() => setFilter('low')}
                active={filter === 'low'}
              />
              <div className="bg-slate-800 rounded-xl border border-slate-700 p-3">
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full bg-slate-800 text-white text-sm focus:outline-none cursor-pointer"
                  style={{ colorScheme: 'dark' }}
                >
                  <option value="all" className="bg-slate-800 text-white">All Categories</option>
                  {DEFAULT_CATEGORIES.map((cat: string) => (
                    <option key={cat} value={cat} className="bg-slate-800 text-white">{cat}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Stock Items Table */}
            <div className="bg-slate-800 rounded-xl overflow-hidden">
              {loading ? (
                <div className="p-12 text-center text-slate-400">Loading...</div>
              ) : filteredItems.length === 0 ? (
                <div className="p-12 text-center">
                  <div className="text-6xl mb-4">📦</div>
                  <h3 className="text-xl font-medium text-white">
                    {searchQuery ? 'No items match your search' : 'No stock items yet'}
                  </h3>
                  <p className="text-slate-400 mb-4">
                    {searchQuery ? 'Try a different search term' : 'Add your first stock item to get started'}
                  </p>
                  {!searchQuery && (
                    <button
                      onClick={() => setShowAddModal(true)}
                      className="px-4 py-2 bg-indigo-600 text-white rounded-lg"
                    >
                      + Add Stock Item
                    </button>
                  )}
                </div>
              ) : (
                <table className="w-full">
                  <thead className="bg-slate-700">
                    <tr>
                      <th className="px-4 py-3 w-10">
                        <input
                          type="checkbox"
                          checked={filteredItems.length > 0 && selectedIds.size === filteredItems.length}
                          onChange={toggleSelectAll}
                          className="rounded bg-slate-700 border-slate-600 text-indigo-600 focus:ring-indigo-500"
                        />
                      </th>
                      <th className="px-4 py-3 text-left text-sm text-slate-300">Item</th>
                      <th className="px-4 py-3 text-left text-sm text-slate-300">Category</th>
                      <th className="px-4 py-3 text-left text-sm text-slate-300">Variants</th>
                      <th className="px-4 py-3 text-left text-sm text-slate-300">Stock</th>
                      <th className="px-4 py-3 text-left text-sm text-slate-300">Pieces</th>
                      <th className="px-4 py-3 text-left text-sm text-slate-300">Price</th>
                      <th className="px-4 py-3 text-left text-sm text-slate-300">Margin</th>
                      <th className="px-4 py-3 text-left text-sm text-slate-300">Night</th>
                      <th className="px-4 py-3 text-left text-sm text-slate-300">Status</th>
                      <th className="px-4 py-3 text-left text-sm text-slate-300">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedStockItems.map((item) => {
                      const margin = item.costPrice > 0
                        ? Math.round(((Number(item.sellPrice) - Number(item.costPrice)) / Number(item.costPrice)) * 100)
                        : 0;
                      return (
                        <tr key={item.id} className="border-t border-slate-700 hover:bg-slate-750">
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              checked={selectedIds.has(item.id)}
                              onChange={() => toggleSelect(item.id)}
                              className="rounded bg-slate-700 border-slate-600 text-indigo-600 focus:ring-indigo-500"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-white font-medium">{item.name}</div>
                            {item.sku && <div className="text-xs text-slate-500">SKU: {item.sku}</div>}
                          </td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-1 bg-slate-700 rounded text-sm text-slate-300">
                              {item.category}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {item.variants && item.variants.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {item.variants.slice(0, 3).map(v => (
                                  <span key={v.id} className="px-2 py-0.5 bg-indigo-500/20 text-indigo-400 rounded text-xs">
                                    {v.name} ({v.currentStock})
                                  </span>
                                ))}
                                {item.variants.length > 3 && (
                                  <span className="text-slate-500 text-xs">+{item.variants.length - 3}</span>
                                )}
                              </div>
                            ) : (
                              // Show "Loose Available" if pricePerPiece is set, otherwise "-"
                              item.pricePerPiece ? (
                                <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-400 rounded text-xs">
                                  Loose Available
                                </span>
                              ) : (
                                <span className="text-slate-500">-</span>
                              )
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`font-semibold ${item.status === 'critical' ? 'text-red-400' :
                              item.status === 'low' ? 'text-amber-400' : 'text-green-400'
                              }`}>
                              {Number(item.currentStock).toFixed(item.unit === 'pc' ? 0 : 2).replace(/\.00$/, '')} {item.unit}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {(() => {
                              // Always use main current_stock × piecesPerPack.
                              // Variant-based calculation was stale — orders deduct from main stock,
                              // not variant stock, so variant piece counts don't reflect real inventory.
                              const ppp = Number(item.piecesPerPack) || 1;
                              if (ppp > 1) {
                                return (
                                  <span className="text-cyan-400 font-medium">
                                    {Math.floor(Number(item.currentStock) * ppp)} pc
                                  </span>
                                );
                              }
                              return <span className="text-slate-500">-</span>;
                            })()}
                          </td>
                          <td className="px-4 py-3 text-white">
                            {item.pricePerPiece ? (
                              <div>
                                <div>₹{Number(item.pricePerPiece).toFixed(0)}<span className="text-xs text-slate-400">/pc</span></div>
                                <div className="text-xs text-slate-400">₹{Number(item.sellPrice).toFixed(0)}/pack</div>
                              </div>
                            ) : (
                              `₹${Number(item.sellPrice).toFixed(0)}`
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`text-sm ${margin >= 30 ? 'text-green-400' : margin >= 15 ? 'text-amber-400' : 'text-red-400'}`}>
                              {margin}%
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm">
                            {(item.nightSurchargePct && item.nightSurchargePct > 0) ? (
                              <span className="text-amber-400">+₹{item.nightSurchargePct}</span>
                            ) : (
                              <span className="text-slate-600">-</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={item.status} />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleRestock(item)}
                                className="px-2 py-1 bg-indigo-600 text-white text-xs rounded hover:bg-indigo-700"
                                title="Add Stock"
                              >
                                📦+
                              </button>
                              {/* Manual Sync for Cigarettes */}
                              {item.category.toLowerCase().includes('cigarette') && (
                                <button
                                  onClick={async (e) => {
                                    e.stopPropagation();
                                    try {
                                      await api.syncCigarettesToMenu(item, item.variants || []);
                                      success('Synced to Menu successfully!');
                                    } catch (err) {
                                      error('Sync failed');
                                    }
                                  }}
                                  className="px-2 py-1 bg-amber-600 text-white text-xs rounded hover:bg-amber-700"
                                  title="Sync to Menu (Fix missing POS item)"
                                >
                                  🔄
                                </button>
                              )}
                              <button
                                onClick={() => handleEdit(item)}
                                className="px-2 py-1 bg-slate-600 text-white text-xs rounded hover:bg-slate-500"
                                title="Edit"
                              >
                                ✏️
                              </button>
                              <button
                                onClick={() => handleDelete(item)}
                                className="px-2 py-1 bg-red-600/20 text-red-400 text-xs rounded hover:bg-red-600/40"
                                title="Delete"
                              >
                                🗑️
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
              <div className="px-4">
                <Pagination
                  page={stockPage}
                  totalPages={totalStockPages}
                  total={filteredItems.length}
                  pageSize={STOCK_PAGE_SIZE}
                  onPageChange={setStockPage}
                />
              </div>
            </div>
          </>
        )}

        {activeTab === 'history' && <StockHistoryTab />}

        {activeTab === 'ingredients' && <IngredientsTab />}

        {activeTab === 'waste' && <WasteTab stockItems={stockItems} onLogWaste={() => setShowWasteModal(true)} />}
      </div>

      {/* Modals */}
      {showAddModal && (
        <AddStockItemModal
          onClose={() => setShowAddModal(false)}
          onSuccess={() => { setShowAddModal(false); fetchStockItems(); }}
        />
      )}

      {showRestockModal && selectedItem && (
        <RestockModal
          item={selectedItem}
          onClose={() => { setShowRestockModal(false); setSelectedItem(null); }}
          onSuccess={() => { setShowRestockModal(false); setSelectedItem(null); fetchStockItems(); }}
        />
      )}

      {showEditModal && selectedItem && (
        <EditStockItemModal
          item={selectedItem}
          onClose={() => { setShowEditModal(false); setSelectedItem(null); }}
          onSuccess={() => { setShowEditModal(false); setSelectedItem(null); fetchStockItems(); }}
        />
      )}

      {showImportModal && (
        <ImportModal
          onClose={() => setShowImportModal(false)}
          onSuccess={() => { setShowImportModal(false); fetchStockItems(); }}
        />
      )}

      {showBillUploadModal && (
        <BillUploadModal
          categories={Array.from(new Set(stockItems.map(i => i.category))).filter(Boolean)}
          onClose={() => setShowBillUploadModal(false)}
          onSuccess={() => { setShowBillUploadModal(false); fetchStockItems(); }}
        />
      )}

      {showWasteModal && (
        <WasteLogModal
          items={stockItems}
          onClose={() => setShowWasteModal(false)}
          onSuccess={() => { setShowWasteModal(false); fetchStockItems(); }}
        />
      )}
    </div>
  );
}

// ====================
// BILL UPLOAD MODAL
// ====================

interface ParsedBillItem {
  name: string;
  quantity: number;
  price: number;
  unit: string;
  category: string;
  selected: boolean;
}

function BillUploadModal({ onClose, onSuccess, categories }: { onClose: () => void; onSuccess: () => void; categories: string[] }) {
  const [file, setFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [parsedItems, setParsedItems] = useState<ParsedBillItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;
    setFile(selectedFile);
    setError(null);
    setParsedItems([]);

    const ext = selectedFile.name.split('.').pop()?.toLowerCase();

    if (ext === 'xlsx' || ext === 'xls') {
      await parseExcel(selectedFile);
    } else if (ext === 'pdf') {
      await parsePDF(selectedFile);
    } else {
      setError('Please upload an Excel (.xlsx) or PDF file');
    }
  };

  const parseExcel = async (file: File) => {
    setParsing(true);
    try {
      const XLSX = await import('xlsx');
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });

      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(firstSheet, { header: 1 }) as string[][];

      // Try to find header row with item/name/qty/price columns
      const items: ParsedBillItem[] = [];
      let headerRow = -1;
      let nameCol = -1, qtyCol = -1, priceCol = -1;

      // Look for header row (all headers must be in the same row)
      for (let i = 0; i < Math.min(jsonData.length, 10); i++) {
        const row = jsonData[i];
        if (!row) continue;

        let rowNameCol = -1, rowQtyCol = -1, rowPriceCol = -1;
        for (let j = 0; j < row.length; j++) {
          const cell = String(row[j] || '').toLowerCase();
          if (cell.includes('item') || cell.includes('name') || cell.includes('product') || cell.includes('description')) {
            rowNameCol = j;
          }
          if (cell.includes('qty') || cell.includes('quantity') || cell.includes('nos') || cell.includes('pcs')) {
            rowQtyCol = j;
          }
          if (cell.includes('rate') || cell.includes('price') || cell.includes('mrp') || cell.includes('amount')) {
            rowPriceCol = j;
          }
        }

        if (rowNameCol !== -1 && (rowQtyCol !== -1 || rowPriceCol !== -1)) {
          nameCol = rowNameCol;
          qtyCol = rowQtyCol;
          priceCol = rowPriceCol;
          headerRow = i;
          break;
        }
      }

      // If no header found, use first row as data with column 0=name, 1=qty, 2=price
      if (headerRow === -1) {
        headerRow = -1;
        nameCol = 0;
        qtyCol = 1;
        priceCol = 2;
      }

      // Parse data rows
      for (let i = headerRow + 1; i < jsonData.length; i++) {
        const row = jsonData[i];
        if (!row || !row[nameCol]) continue;

        const name = String(row[nameCol] || '').trim();
        if (!name || name.length < 2) continue;
        // Skip invoice metadata rows (totals, tax lines, etc.)
        if (INVOICE_BLACKLIST.some(k => name.toLowerCase().includes(k))) continue;

        const qty = parseFloat(String(row[qtyCol] || '1').replace(/[^\d.]/g, '')) || 1;
        const price = parseFloat(String(row[priceCol] || '0').replace(/[^\d.]/g, '')) || 0;

        items.push({
          name,
          quantity: qty,
          price,
          unit: 'pc',
          category: guessCategory(name),
          selected: true,
        });
      }

      if (items.length === 0) {
        setError('No items found in the Excel file. Make sure it has columns like Name, Qty, Price.');
      } else {
        setParsedItems(items);
      }
    } catch (err) {
      console.error('Excel parse error:', err);
      setError('Failed to parse Excel file');
    } finally {
      setParsing(false);
    }
  };

  const parsePDF = async (file: File) => {
    setParsing(true);
    try {
      // Send PDF to server-side API route (avoids CSP issues with CDN scripts)
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/parse-invoice', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Server failed to parse the invoice');
      }

      const items: ParsedBillItem[] = data.items ?? [];

      if (items.length === 0) {
        setError('No items found in this PDF. Try Excel (.xlsx) format for better results.');
      } else {
        setParsedItems(items);
        setError(null);
      }
    } catch (err: any) {
      console.error('PDF parse error:', err);
      setError(err.message || 'Failed to parse PDF. Try Excel format instead.');
    } finally {
      setParsing(false);
    }
  };

  const toggleItem = (index: number) => {
    setParsedItems(items => items.map((item, i) =>
      i === index ? { ...item, selected: !item.selected } : item
    ));
  };

  const updateItem = (index: number, field: keyof ParsedBillItem, value: string | number) => {
    setParsedItems(items => items.map((item, i) =>
      i === index ? { ...item, [field]: value } : item
    ));
  };

  const [importProgress, setImportProgress] = useState({ done: 0, total: 0 });

  const handleImport = async () => {
    const selectedItems = parsedItems.filter(item => item.selected);
    if (selectedItems.length === 0) {
      setError('Please select at least one item to import');
      return;
    }

    setImporting(true);
    setError(null);
    let successCount = 0;
    let failCount = 0;
    setImportProgress({ done: 0, total: selectedItems.length });

    for (const item of selectedItems) {
      try {
        await api.createStockItem({
          name: item.name,
          category: item.category || 'Other',
          unit: item.unit,
          costPrice: item.price,
          sellPrice: item.price,
          currentStock: item.quantity,
          minStock: 5,
        });
        successCount++;
      } catch (err: any) {
        console.error('Failed to import:', item.name, err);
        failCount++;
      }
      setImportProgress({ done: successCount + failCount, total: selectedItems.length });
    }

    setImporting(false);
    if (failCount > 0) {
      setError(`Imported ${successCount} items. ${failCount} failed.`);
      if (successCount > 0) {
        // Partial success — still refresh parent list
        setTimeout(() => onSuccess(), 1500);
      }
    } else {
      onSuccess();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-6 border-b border-slate-700 flex justify-between items-center">
          <div>
            <h2 className="text-xl font-bold text-white">📄 Upload Supplier Bill</h2>
            <p className="text-sm text-slate-400">Import items from Excel or PDF invoice</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl">&times;</button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {/* File Upload */}
          <div className="mb-6">
            <label className="block w-full">
              <div className="border-2 border-dashed border-slate-600 rounded-xl p-8 text-center hover:border-indigo-500 transition cursor-pointer">
                {file ? (
                  <div>
                    <span className="text-4xl block mb-2">{file.name.endsWith('.pdf') ? '📄' : '📊'}</span>
                    <p className="text-white font-medium">{file.name}</p>
                    <p className="text-slate-400 text-sm">{(file.size / 1024).toFixed(1)} KB</p>
                  </div>
                ) : (
                  <div>
                    <span className="text-4xl block mb-2">📁</span>
                    <p className="text-white">Drop file here or click to browse</p>
                    <p className="text-slate-400 text-sm mt-2">Supports: Excel (.xlsx) and PDF</p>
                  </div>
                )}
              </div>
              <input
                type="file"
                accept=".xlsx,.xls,.pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          {/* Error */}
          {error && (
            <div className="bg-red-500/20 border border-red-500/50 rounded-lg p-4 mb-6 text-red-400">
              {error}
            </div>
          )}

          {/* Parsing Indicator */}
          {parsing && (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500 mx-auto mb-4"></div>
              <p className="text-slate-400">Parsing file...</p>
            </div>
          )}

          {/* Preview Table */}
          {parsedItems.length > 0 && (
            <div>
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-medium text-white">
                  Found {parsedItems.length} items
                </h3>
                <span className="text-slate-400 text-sm">
                  {parsedItems.filter(i => i.selected).length} selected for import
                </span>
              </div>

              <div className="bg-slate-900 rounded-xl overflow-hidden">
                <table className="w-full">
                  <thead className="bg-slate-800">
                    <tr>
                      <th className="py-3 px-4 text-left text-slate-400 font-medium w-10">
                        <input
                          type="checkbox"
                          checked={parsedItems.every(i => i.selected)}
                          onChange={(e) => setParsedItems(items => items.map(i => ({ ...i, selected: e.target.checked })))}
                          className="rounded"
                        />
                      </th>
                      <th className="py-3 px-4 text-left text-slate-400 font-medium">Item Name</th>
                      <th className="py-3 px-4 text-left text-slate-400 font-medium w-32">Category</th>
                      <th className="py-3 px-4 text-right text-slate-400 font-medium w-24">Qty</th>
                      <th className="py-3 px-4 text-right text-slate-400 font-medium w-24">Price (₹)</th>
                      <th className="py-3 px-4 text-center text-slate-400 font-medium w-24">Unit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700">
                    {parsedItems.map((item, index) => (
                      <tr key={index} className={item.selected ? 'bg-slate-800/50' : 'opacity-50'}>
                        <td className="py-3 px-4">
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={() => toggleItem(index)}
                            className="rounded"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) => updateItem(index, 'name', e.target.value)}
                            className="w-full bg-transparent text-white focus:bg-slate-700 rounded px-2 py-1"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="text"
                            value={item.category || ''}
                            onChange={(e) => updateItem(index, 'category', e.target.value)}
                            className="w-full bg-transparent text-white focus:bg-slate-700 rounded px-2 py-1"
                            list="category-suggestions"
                            placeholder="Select..."
                          />
                          <datalist id="category-suggestions">
                            {/* Merge fetched categories with keywords */}
                            {Array.from(new Set([...categories, ...Object.keys(CATEGORY_KEYWORDS), ...DEFAULT_CATEGORIES])).map(cat => (
                              <option key={cat} value={cat} />
                            ))}
                          </datalist>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            value={item.quantity}
                            onChange={(e) => updateItem(index, 'quantity', parseFloat(e.target.value) || 0)}
                            className="w-full bg-transparent text-white text-right focus:bg-slate-700 rounded px-2 py-1"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            value={item.price}
                            onChange={(e) => updateItem(index, 'price', parseFloat(e.target.value) || 0)}
                            className="w-full bg-transparent text-white text-right focus:bg-slate-700 rounded px-2 py-1"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={item.unit}
                            onChange={(e) => updateItem(index, 'unit', e.target.value)}
                            className="w-full bg-slate-700 text-white rounded px-2 py-1 text-center"
                            style={{ colorScheme: 'dark' }}
                          >
                            <option value="pc" className="bg-slate-700 text-white">pc</option>
                            <option value="kg" className="bg-slate-700 text-white">kg</option>
                            <option value="L" className="bg-slate-700 text-white">L</option>
                            <option value="pack" className="bg-slate-700 text-white">pack</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-6 border-t border-slate-700 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-6 py-3 bg-slate-700 text-white rounded-lg hover:bg-slate-600"
          >
            Cancel
          </button>
          <button
            onClick={handleImport}
            disabled={importing || parsedItems.filter(i => i.selected).length === 0}
            className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
          >
            {importing ? `Importing ${importProgress.done}/${importProgress.total}...` : `Import ${parsedItems.filter(i => i.selected).length} Items`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ====================
// COMPONENTS
// ====================

function AlertCard({ title, count, color, onClick, active }: {
  title: string;
  count: number;
  color: 'amber' | 'red' | 'blue';
  onClick: () => void;
  active: boolean;
}) {
  const colors = {
    amber: 'bg-amber-500/20 border-amber-500 text-amber-400',
    red: 'bg-red-500/20 border-red-500 text-red-400',
    blue: 'bg-blue-500/20 border-blue-500 text-blue-400',
  };

  return (
    <button
      onClick={onClick}
      className={`p-3 rounded-xl border-2 text-left transition ${active ? colors[color] : 'bg-slate-800 border-slate-700 text-slate-400'}`}
    >
      <p className="text-2xl font-bold">{count}</p>
      <p className="text-xs">{title}</p>
    </button>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    ok: 'bg-green-500/20 text-green-400',
    low: 'bg-amber-500/20 text-amber-400',
    critical: 'bg-red-500/20 text-red-400',
  };
  const labels: Record<string, string> = {
    ok: 'In Stock',
    low: 'Low',
    critical: 'Critical',
  };
  return (
    <span className={`px-2 py-1 rounded-full text-xs font-medium ${styles[status] || styles.ok}`}>
      {labels[status] || 'In Stock'}
    </span>
  );
}

// ====================
// INGREDIENTS TAB
// ====================

interface Ingredient {
  id: string;
  name: string;
  category: string;
  currentStock: number;
  minStock: number;
  unit: string;
  costPerUnit: number;
}

function IngredientsTab() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [categories] = useState(['Vegetables', 'Meat', 'Dairy', 'Grains', 'Spices', 'Other']);

  useEffect(() => {
    fetchIngredients();
  }, []);

  const fetchIngredients = async () => {
    try {
      setLoading(true);
      const data = await api.getIngredients();
      setIngredients(data);
    } catch (err) {
      console.error('Failed to load ingredients:', err);
      // Mock data for demo
      setIngredients([
        { id: '1', name: 'Tomatoes', category: 'Vegetables', currentStock: 5, minStock: 10, unit: 'kg', costPerUnit: 40 },
        { id: '2', name: 'Burger Patties', category: 'Meat', currentStock: 20, minStock: 50, unit: 'pcs', costPerUnit: 25 },
        { id: '3', name: 'Burger Buns', category: 'Grains', currentStock: 100, minStock: 50, unit: 'pcs', costPerUnit: 8 },
        { id: '4', name: 'Lettuce', category: 'Vegetables', currentStock: 2, minStock: 5, unit: 'kg', costPerUnit: 80 },
        { id: '5', name: 'Cheese Slices', category: 'Dairy', currentStock: 50, minStock: 30, unit: 'pcs', costPerUnit: 12 },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const getStatus = (current: number, min: number) => {
    if (current <= min * 0.2) return 'critical';
    if (current <= min) return 'low';
    return 'ok';
  };

  const filteredIngredients = ingredients.filter(ing =>
    ing.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ing.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const lowStockCount = ingredients.filter(i => getStatus(i.currentStock, i.minStock) !== 'ok').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="relative w-64">
          <span className="absolute left-3 top-3 text-slate-500">🔍</span>
          <input
            type="text"
            placeholder="Search ingredients..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl pl-10 pr-4 py-3"
          />
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
        >
          + Add Ingredient
        </button>
      </div>

      {/* Low Stock Alert */}
      {lowStockCount > 0 && (
        <div className="bg-amber-500/20 border border-amber-500/50 rounded-xl p-4 flex items-center gap-3">
          <span className="text-2xl">⚠️</span>
          <p className="text-amber-400">{lowStockCount} ingredient(s) running low</p>
        </div>
      )}

      {/* Ingredients Table */}
      {loading ? (
        <div className="text-center py-8 text-slate-400">Loading ingredients...</div>
      ) : (
        <div className="bg-slate-800 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-900">
              <tr>
                <th className="text-left py-3 px-4 text-slate-400 font-medium">Name</th>
                <th className="text-left py-3 px-4 text-slate-400 font-medium">Category</th>
                <th className="text-right py-3 px-4 text-slate-400 font-medium">Stock</th>
                <th className="text-right py-3 px-4 text-slate-400 font-medium">Min</th>
                <th className="text-right py-3 px-4 text-slate-400 font-medium">Cost</th>
                <th className="text-center py-3 px-4 text-slate-400 font-medium">Status</th>
                <th className="text-right py-3 px-4 text-slate-400 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700">
              {filteredIngredients.map(ing => {
                const status = getStatus(ing.currentStock, ing.minStock);
                return (
                  <tr key={ing.id} className="hover:bg-slate-700/50">
                    <td className="py-3 px-4 text-white">{ing.name}</td>
                    <td className="py-3 px-4 text-slate-400">{ing.category}</td>
                    <td className="py-3 px-4 text-right text-white">{ing.currentStock} {ing.unit}</td>
                    <td className="py-3 px-4 text-right text-slate-400">{ing.minStock} {ing.unit}</td>
                    <td className="py-3 px-4 text-right text-slate-400">₹{ing.costPerUnit}/{ing.unit}</td>
                    <td className="py-3 px-4 text-center"><StatusBadge status={status} /></td>
                    <td className="py-3 px-4 text-right">
                      <button className="px-3 py-1 bg-indigo-600 text-white rounded text-sm">
                        Restock
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Ingredient Modal */}
      {showAddModal && (
        <AddIngredientModal
          categories={categories}
          onClose={() => setShowAddModal(false)}
          onSuccess={() => { setShowAddModal(false); fetchIngredients(); }}
        />
      )}
    </div>
  );
}

function AddIngredientModal({ categories, onClose, onSuccess }: {
  categories: string[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { success, error } = useToastActions();
  const [formData, setFormData] = useState({
    name: '',
    category: 'Vegetables',
    unit: 'kg',
    currentStock: '',
    minStock: '5',
    costPerUnit: '',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.createIngredient({
        name: formData.name,
        category: formData.category,
        unit: formData.unit,
        currentStock: Number(formData.currentStock),
        minStock: Number(formData.minStock),
        costPerUnit: Number(formData.costPerUnit),
      });
      success('Ingredient added successfully');
      onSuccess();
    } catch (err: any) {
      console.error('Failed to create ingredient:', err);
      error(err.message || 'Failed to create ingredient');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800 rounded-2xl w-full max-w-md">
        <div className="p-6 border-b border-slate-700 flex justify-between items-center">
          <h2 className="text-xl font-bold text-white">Add Ingredient</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm text-slate-400 mb-1">Name *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
              placeholder="Tomatoes"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-slate-400 mb-1">Category</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
              >
                {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Unit</label>
              <select
                value={formData.unit}
                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
              >
                <option value="kg">Kilograms (kg)</option>
                <option value="g">Grams (g)</option>
                <option value="L">Litres (L)</option>
                <option value="ml">Millilitres (ml)</option>
                <option value="pcs">Pieces (pcs)</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-slate-400 mb-1">Current Stock</label>
              <input
                type="number"
                value={formData.currentStock}
                onChange={(e) => setFormData({ ...formData, currentStock: e.target.value })}
                className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
                placeholder="10"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Min Alert</label>
              <input
                type="number"
                value={formData.minStock}
                onChange={(e) => setFormData({ ...formData, minStock: e.target.value })}
                className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
                placeholder="5"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Cost per Unit (₹)</label>
            <input
              type="number"
              value={formData.costPerUnit}
              onChange={(e) => setFormData({ ...formData, costPerUnit: e.target.value })}
              className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
              placeholder="40"
            />
          </div>
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 bg-slate-700 text-white rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              {loading ? 'Adding...' : 'Add Ingredient'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ====================
// ADD STOCK ITEM MODAL
// ====================

function AddStockItemModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const { success, error } = useToastActions();
  // Load categories from API
  const [categories, setCategories] = useState<StockCategory[]>([]);
  const [showNewCategoryInput, setShowNewCategoryInput] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryType, setNewCategoryType] = useState<'sellable' | 'ingredient'>('sellable');
  const [categoriesLoading, setCategoriesLoading] = useState(true);

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      const cats = await api.getStockCategories();
      setCategories(cats);
    } catch (err) {
      console.error('Failed to load categories:', err);
      // Use default categories as fallback
      setCategories(DEFAULT_CATEGORIES.map((name, idx) => ({
        id: `default-${idx}`,
        name,
        type: name === 'Vegetables' || name === 'Raw Materials' ? 'ingredient' : 'sellable',
        hasNightPricing: name === 'Cigarettes',
      })) as StockCategory[]);
    } finally {
      setCategoriesLoading(false);
    }
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) return;
    try {
      const result = await api.createStockCategory({
        name: newCategoryName.trim(),
        type: newCategoryType,
        hasNightPricing: false,
      });
      if (result.category) {
        setCategories([...categories, result.category]);
        setFormData(prev => ({ ...prev, category: result.category.name }));
        setShowNewCategoryInput(false);
        setNewCategoryName('');
        success('Category created');
      }
    } catch (err) {
      console.error('Failed to create category:', err);
      error('Failed to create category');
    }
  };
  const [formData, setFormData] = useState({
    category: '',
    name: '',
    itemType: '',
    sku: '',
    unit: 'pc',
    currentStock: '0',
    piecesPerPack: '', // Must be entered explicitly — 10 or 20 for cigarettes
    pricePerPiece: '', // Price per single piece (cigarettes only)
    sellPrice: '', // Sell price
    costPrice: '',
    minStock: '5',
    nightSurchargeRs: '0', // Fixed ₹ amount per piece at night
    imageUrl: '', // Product image
  });
  const [variants, setVariants] = useState<{ name: string; piecesPerPack: string; sellPrice: string; currentStock: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showVarietySuggestions, setShowVarietySuggestions] = useState(false);
  const [isForSale, setIsForSale] = useState(true);

  const isCigaretteCategory = ['cigarettes', 'cigerretes', 'cigarretes', 'cigarette'].includes(formData.category?.toLowerCase() || '');

  // Auto-set isForSale and default unit based on category
  useEffect(() => {
    if (!formData.category) return;
    const catObj = categories.find(c => c.name === formData.category);
    if (catObj) {
      setIsForSale(catObj.type === 'sellable');
    } else {
      const isIng = ['Vegetables', 'Raw Materials', 'Packaging', 'Ingredients', 'Dairy'].includes(formData.category);
      setIsForSale(!isIng);
    }
    // Set sensible default unit per category
    const cat = formData.category.toLowerCase();
    if (cat.includes('vegetable') || cat.includes('veggie') || cat.includes('raw material')) {
      setFormData(prev => ({ ...prev, unit: 'kg' }));
    } else if (cat.includes('beverage') || cat.includes('cold drink') || cat.includes('drink') || cat.includes('juice') || cat.includes('water') || cat.includes('beer')) {
      setFormData(prev => ({ ...prev, unit: 'bottle' }));
    } else if (cat.includes('cigarette') || cat.includes('cigar')) {
      setFormData(prev => ({ ...prev, unit: 'pack' }));
    }
  }, [formData.category, categories]);

  // Auto-fetch Variety Image
  useEffect(() => {
    const brandData = PRODUCT_DATABASE.find(p => p.brand.toLowerCase() === formData.name.toLowerCase());
    if (brandData && brandData.images) {
      const varietyImg = brandData.images[formData.itemType as keyof typeof brandData.images] || brandData.images.default;
      if (varietyImg && formData.imageUrl !== varietyImg) {
        setFormData(prev => ({ ...prev, imageUrl: varietyImg }));
      }
    }
  }, [formData.name, formData.itemType]);

  const suggestions = useMemo(() => {
    if (!formData.name || formData.name.length < 2) return [];
    // Only suggest brands that match the brand field
    return PRODUCT_DATABASE.filter(p =>
      p.brand.toLowerCase().includes(formData.name.toLowerCase()) &&
      p.brand.toLowerCase() !== formData.name.toLowerCase()
    );
  }, [formData.name]);

  const varietySuggestions = useMemo(() => {
    const nameLower = formData.name.toLowerCase().trim();
    const selectedBrand = PRODUCT_DATABASE.find(p => p.brand.toLowerCase() === nameLower);
    if (!selectedBrand || !selectedBrand.variants) return [];

    // If user has typed something in itemType, filter the brand's variants
    if (formData.itemType) {
      const typeLower = formData.itemType.toLowerCase().trim();
      return selectedBrand.variants.filter(v =>
        v.toLowerCase().includes(typeLower) &&
        v.toLowerCase() !== typeLower
      );
    }
    // If itemType is empty, show all variants for that brand
    return selectedBrand.variants;
  }, [formData.name, formData.itemType]);

  const handleAutoFill = (product: any) => {
    setFormData(prev => ({
      ...prev,
      name: product.brand,
      category: product.category,
      unit: product.unit || 'pc',
      pricePerPiece: product.pricePerPiece ? String(product.pricePerPiece) : prev.pricePerPiece,
      sellPrice: product.sellPrice ? String(product.sellPrice) : prev.sellPrice,
      costPrice: product.costPrice ? String(product.costPrice) : prev.costPrice,
      piecesPerPack: product.piecesPerPack ? String(product.piecesPerPack) : prev.piecesPerPack,
      imageUrl: product.images?.default || '',
      // Clear itemType so user can pick a variety
      itemType: ''
    }));
    setShowSuggestions(false);
    // Automatically show varieties after picking a brand
    setShowVarietySuggestions(true);
  };

  // Clear variants only when switching away from cigarette categories
  useEffect(() => {
    if (!isCigaretteCategory) {
      setVariants([]);
    }
  }, [formData.category]);

  // Auto-calculate pack prices from per-piece price (cigarettes only)
  useEffect(() => {
    if (!isCigaretteCategory) return;
    const perPiece = Number(formData.pricePerPiece) || 0;
    if (perPiece > 0) {
      const piecesInPack = Number(formData.piecesPerPack) || 20;
      setFormData(prev => ({ ...prev, sellPrice: String(perPiece * piecesInPack) }));
      setVariants(prev => prev.map(v => ({
        ...v,
        sellPrice: String(perPiece * (Number(v.piecesPerPack) || 10))
      })));
    }
  }, [formData.pricePerPiece, formData.piecesPerPack, isCigaretteCategory]);

  const addVariant = () => {
    const perPiece = Number(formData.pricePerPiece) || 0;
    setVariants([...variants, { name: '', piecesPerPack: '10', sellPrice: String(perPiece * 10), currentStock: '0' }]);
  };

  const removeVariant = (index: number) => {
    setVariants(variants.filter((_, i) => i !== index));
  };

  const updateVariant = (index: number, field: string, value: string) => {
    const updated = [...variants];
    (updated[index] as any)[field] = value;
    // If piecesPerPack changed, recalculate price
    if (field === 'piecesPerPack' && formData.pricePerPiece) {
      updated[index].sellPrice = String(Number(formData.pricePerPiece) * Number(value));
    }
    setVariants(updated);
  };

  const margin = formData.costPrice && formData.sellPrice
    ? Math.round(((Number(formData.sellPrice) - Number(formData.costPrice)) / Number(formData.costPrice)) * 100)
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // piecesPerPack always comes from the form field — never inferred from variants,
      // which could be a different pack size (e.g. 10-pack variant ≠ main stock unit).
      const effectivePiecesPerPack = Number(formData.piecesPerPack) || 1;

      await api.createStockItem({
        category: formData.category,
        name: formData.itemType ? `${formData.name} ${formData.itemType}` : formData.name,
        sku: formData.sku || undefined,
        unit: formData.unit,
        currentStock: Number(formData.currentStock),
        sellPrice: Number(formData.sellPrice),
        costPrice: Number(formData.costPrice) || 0,
        minStock: Number(formData.minStock),
        nightSurchargePct: Number(formData.nightSurchargeRs) || 0,
        pricePerPiece: Number(formData.pricePerPiece) || undefined,
        piecesPerPack: effectivePiecesPerPack, // Now properly saved!
        imageUrl: formData.imageUrl || undefined,
        variants: variants.filter(v => v.name).length > 0 ? variants.filter(v => v.name).map(v => ({
          name: v.name,
          sellPrice: Number(v.sellPrice) || Number(formData.sellPrice),
          currentStock: Number(v.currentStock),
          piecesPerPack: Number(v.piecesPerPack) || 10,
        })) : undefined,
      });
      success('Stock item added successfully');
      onSuccess();
    } catch (err: any) {
      console.error('Failed to create stock item:', err);
      error(err.message || 'Failed to create stock item');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-slate-700 flex justify-between items-center sticky top-0 bg-slate-800 z-10">
          <h2 className="text-xl font-bold text-white">Add Stock Item</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl">&times;</button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Auto-fill Search */}

          {/* Row 1: Category + Name */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-slate-400 mb-1">Category *</label>
              {showNewCategoryInput ? (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
                    placeholder="New category name..."
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <select
                      value={newCategoryType}
                      onChange={(e) => setNewCategoryType(e.target.value as 'sellable' | 'ingredient')}
                      className="flex-1 bg-slate-600 text-white rounded px-2 py-1 text-sm"
                    >
                      <option value="sellable">🏷️ Sellable</option>
                      <option value="ingredient">🥬 Ingredient</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleCreateCategory}
                      className="px-3 py-1 bg-indigo-600 text-white rounded text-sm"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewCategoryInput(false)}
                      className="px-3 py-1 bg-slate-600 text-white rounded text-sm"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <select
                  value={formData.category}
                  onChange={(e) => {
                    if (e.target.value === '__NEW__') {
                      setShowNewCategoryInput(true);
                      return;
                    }
                    setFormData({ ...formData, category: e.target.value });
                  }}
                  className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
                  required
                >
                  {categoriesLoading ? (
                    <option value="">Loading...</option>
                  ) : (
                    <>
                      <option value="">— Select Category —</option>
                      {categories.map(cat => (
                        <option key={cat.id} value={cat.name}>
                          {cat.icon || ''} {cat.name}
                        </option>
                      ))}
                      <option value="__NEW__">➕ Add New Category...</option>
                    </>
                  )}
                </select>
              )}

              <div className="mt-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isForSale"
                  checked={isForSale}
                  onChange={(e) => setIsForSale(e.target.checked)}
                  className="w-4 h-4 rounded bg-slate-700 border-slate-600 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-slate-800"
                />
                <label htmlFor="isForSale" className="text-sm text-slate-300 cursor-pointer select-none">
                  Available for Sale
                </label>
              </div>
            </div>
            <div className="relative">
              <label className="block text-sm text-slate-400 mb-1">
                {isCigaretteCategory ? 'Brand / Main Name *' : 'Item Name *'}
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => {
                  setFormData({ ...formData, name: e.target.value });
                  setShowSuggestions(true);
                }}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5 outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder={isCigaretteCategory ? 'e.g. Marlboro, Classic' : 'e.g. Coca Cola, Onion, Kingfisher'}
                required
                autoComplete="off"
              />
              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute z-50 w-full mt-1 bg-slate-800 border border-slate-600 rounded-lg shadow-xl max-h-48 overflow-y-auto">
                  {suggestions.map((product, i) => (
                    <button
                      key={i}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleAutoFill(product);
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-slate-700 border-b border-slate-700 last:border-0"
                    >
                      <div className="font-medium text-white">{product.brand}</div>
                      <div className="text-xs text-slate-400">{product.category}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {isCigaretteCategory && (
              <div className="mt-3 relative">
                <label className="block text-sm text-slate-400 mb-1">Type / Variety (e.g. Lights, Kings, Menthol)</label>
                <input
                  type="text"
                  value={formData.itemType}
                  onChange={(e) => {
                    setFormData({ ...formData, itemType: e.target.value });
                    setShowVarietySuggestions(true);
                  }}
                  onFocus={() => setShowVarietySuggestions(true)}
                  onBlur={() => setTimeout(() => setShowVarietySuggestions(false), 200)}
                  className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5 text-sm border border-slate-600 focus:border-indigo-500 placeholder-slate-500 outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. Gold, Red, Lights"
                  autoComplete="off"
                />
                {showVarietySuggestions && varietySuggestions.length > 0 && (
                  <div className="absolute z-50 w-full mt-1 bg-slate-800 border border-slate-600 rounded-lg shadow-xl max-h-48 overflow-y-auto">
                    {varietySuggestions.map((variant, i) => (
                      <button
                        key={i}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setFormData(prev => ({ ...prev, itemType: variant }));
                          setShowVarietySuggestions(false);
                        }}
                        className="w-full text-left px-4 py-2 hover:bg-slate-700 border-b border-slate-700 last:border-0"
                      >
                        <div className="text-sm text-white">{variant}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Row 2: Initial Stock (HIGHLIGHTED) */}
          <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4">
            <label className="block text-sm text-green-400 mb-2 font-medium">📦 Initial Stock *</label>
            <div className="flex gap-4">
              <input
                type="number"
                value={formData.currentStock}
                onChange={(e) => setFormData({ ...formData, currentStock: e.target.value })}
                className="flex-1 bg-slate-700 text-white rounded-lg px-3 py-2.5 text-lg"
                placeholder="50"
                min="0"
              />
              <select
                value={formData.unit}
                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                className="w-36 bg-slate-700 text-white rounded-lg px-3 py-2.5"
              >
                <option value="pc">Pieces</option>
                <option value="pack">Packs</option>
                <option value="bottle">Bottles</option>
                <option value="can">Cans</option>
                <option value="kg">Kg</option>
                <option value="g">Grams</option>
                <option value="L">Litres</option>
                <option value="ml">ml</option>
                <option value="bunch">Bunch</option>
                <option value="cup">Cups</option>
                <option value="box">Box</option>
              </select>
            </div>
          </div>

          {/* Row 3: SKU + Min Stock + Pcs per Pack (cigarettes only) */}
          <div className={`grid gap-4 ${isCigaretteCategory ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <div>
              <label className="block text-sm text-slate-400 mb-1">SKU (Optional)</label>
              <input
                type="text"
                value={formData.sku}
                onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
                placeholder="ITEM-001"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Min Stock Alert</label>
              <input
                type="number"
                value={formData.minStock}
                onChange={(e) => setFormData({ ...formData, minStock: e.target.value })}
                className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
                placeholder="5"
              />
            </div>
            {isCigaretteCategory && (
              <div>
                <label className="block text-sm text-slate-400 mb-1">Pieces Per Pack <span className="text-rose-400">*</span></label>
                <input
                  type="number"
                  value={formData.piecesPerPack}
                  onChange={(e) => setFormData({ ...formData, piecesPerPack: e.target.value })}
                  className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5 border border-indigo-500/30"
                  placeholder="e.g. 10 or 20"
                  min="1"
                  required
                />
              </div>
            )}
          </div>

          {/* Row 4: Pricing */}
          {isForSale && (
            isCigaretteCategory ? (
              <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-xl p-4 space-y-3">
                <label className="block text-sm text-indigo-400 font-medium">💰 Pricing</label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Price Per Piece (₹) *</label>
                    <input
                      type="number"
                      value={formData.pricePerPiece}
                      onChange={(e) => setFormData({ ...formData, pricePerPiece: e.target.value })}
                      className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5 text-xl font-bold"
                      placeholder="22"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Pack Price (auto-calculated)</label>
                    <div className="bg-slate-800 rounded-lg px-3 py-2.5 text-white font-semibold text-lg">
                      {formData.sellPrice ? `₹${formData.sellPrice}` : '—'}
                      <span className="text-xs text-slate-400 font-normal ml-1">for {formData.piecesPerPack} pieces</span>
                    </div>
                  </div>
                </div>
                {formData.pricePerPiece && formData.piecesPerPack && (
                  <div className="text-xs text-slate-400 bg-slate-800/50 rounded-lg px-3 py-2">
                    1 piece = ₹{formData.pricePerPiece} &nbsp;·&nbsp; 1 pack ({formData.piecesPerPack} pcs) = ₹{formData.sellPrice}
                    {Number(formData.nightSurchargeRs) > 0 && (
                      <span className="text-amber-400"> &nbsp;·&nbsp; Night: ₹{Number(formData.pricePerPiece) + Number(formData.nightSurchargeRs)}/piece</span>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-xl p-4">
                <label className="block text-sm text-indigo-400 mb-2 font-medium">💰 Sell Price (₹) *</label>
                <input
                  type="number"
                  value={formData.sellPrice}
                  onChange={(e) => setFormData({ ...formData, sellPrice: e.target.value })}
                  className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5 text-xl font-bold"
                  placeholder="e.g. 60"
                />
              </div>
            )
          )}

          {/* Row 5: Cost + Night Surcharge (cigarettes only) */}
          <div className={`grid gap-4 ${isCigaretteCategory && isForSale ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <div>
              <label className="block text-sm text-slate-400 mb-1">
                {isCigaretteCategory ? 'Cost per Pack (₹)' : 'Cost Price (₹)'}
              </label>
              <input
                type="number"
                value={formData.costPrice}
                onChange={(e) => setFormData({ ...formData, costPrice: e.target.value })}
                className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
                placeholder={isCigaretteCategory ? '180' : '40'}
              />
            </div>
            {isCigaretteCategory && isForSale && (
              <div>
                <label className="block text-sm text-slate-400 mb-1">Night Extra (₹/piece)</label>
                <input
                  type="number"
                  value={formData.nightSurchargeRs}
                  onChange={(e) => setFormData({ ...formData, nightSurchargeRs: e.target.value })}
                  className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
                  placeholder="2"
                />
                <p className="text-xs text-slate-500 mt-1">12AM-6AM: ₹{Number(formData.pricePerPiece || 0) + Number(formData.nightSurchargeRs || 0)}/pc</p>
              </div>
            )}
            <div className="flex items-end">
              {margin !== null && (
                <div className={`w-full rounded-lg px-3 py-2.5 text-center ${margin >= 30 ? 'bg-green-500/20 text-green-400' : margin >= 15 ? 'bg-amber-500/20 text-amber-400' : 'bg-red-500/20 text-red-400'}`}>
                  {margin}% margin
                </div>
              )}
            </div>
          </div>

          {/* Variants Section */}
          {isForSale && (
            <div className="border border-slate-600 rounded-xl p-4 mt-4">
              <div className="flex justify-between items-center mb-3">
                <div>
                  <h3 className="text-white font-medium">Variants</h3>
                  <p className="text-xs text-slate-500">
                    {isCigaretteCategory ? 'For pack sizes (10pc, 20pc)' : 'Optional: sizes, volumes, or pack options'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addVariant}
                  className="text-sm text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                >
                  <span>+</span> Add Variant
                </button>
              </div>

              {variants.length > 0 && (
                <div className="grid grid-cols-5 gap-2 px-2 pb-2 text-[10px] uppercase font-bold text-slate-500">
                  <div className="col-span-1">Name</div>
                  <div>Pcs/Pack</div>
                  <div>Price (₹)</div>
                  <div>Stock (Qty)</div>
                  <div></div>
                </div>
              )}

              {variants.length > 0 ? (
                <div className="space-y-2">
                  {variants.map((variant, idx) => (
                    <div key={idx} className="grid grid-cols-5 gap-2 items-center bg-slate-700/50 rounded-lg p-2">
                      <input
                        type="text"
                        value={variant.name}
                        onChange={(e) => updateVariant(idx, 'name', e.target.value)}
                        className="bg-slate-700 text-white rounded px-2 py-1.5 text-sm"
                        placeholder="10 Pack"
                      />
                      <input
                        type="number"
                        value={variant.piecesPerPack}
                        onChange={(e) => updateVariant(idx, 'piecesPerPack', e.target.value)}
                        className="bg-slate-700 text-white rounded px-2 py-1.5 text-sm"
                        placeholder="Qty/Pack"
                        title="Pieces inside this pack"
                      />
                      <input
                        type="number"
                        value={variant.sellPrice}
                        onChange={(e) => updateVariant(idx, 'sellPrice', e.target.value)}
                        className="bg-slate-700 text-white rounded px-2 py-1.5 text-sm"
                        placeholder="₹ Price"
                      />
                      <input
                        type="number"
                        value={variant.currentStock}
                        onChange={(e) => updateVariant(idx, 'currentStock', e.target.value)}
                        className="bg-slate-700 text-white rounded px-2 py-1.5 text-sm"
                        placeholder="Stock"
                      />
                      <button
                        type="button"
                        onClick={() => removeVariant(idx)}
                        className="text-red-400 hover:text-red-300 text-sm"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500 text-sm text-center py-2">No variants - item will be sold as single unit</p>
              )}
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 bg-slate-700 text-white rounded-lg hover:bg-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 font-medium"
            >
              {loading ? 'Creating...' : '✓ Create Stock Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ====================
// EDIT STOCK ITEM MODAL
// ====================

function EditStockItemModal({ item, onClose, onSuccess }: { item: StockItem; onClose: () => void; onSuccess: () => void }) {
  const { success, error } = useToastActions();
  const [categories, setCategories] = useState<StockCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      const cats = await api.getStockCategories();
      setCategories(cats);
    } catch (err) {
      console.error('Failed to load categories:', err);
    } finally {
      setCategoriesLoading(false);
    }
  };

  const isCigCategory = (cat: string) =>
    ['cigarettes', 'cigerretes', 'cigarretes', 'cigarette'].includes(cat?.toLowerCase() || '');

  // For cigarettes: try to split "Marlboro Gold" → name="Marlboro", itemType="Gold"
  // For other items: use the full name as-is, no splitting
  const isItemCig = isCigCategory(item.category);
  const extractedBrand = isItemCig
    ? item.name.replace(/ (Lights|Kings|Menthol|Compact|Regular|Milds|Red|Gold|Small|Hard|Soft|10s|20s)$/i, '')
    : item.name;
  const extractedType = isItemCig
    ? (item.name.match(/(Lights|Kings|Menthol|Compact|Regular|Milds|Red|Gold|Small|Hard|Soft|10s|20s)$/i)?.[0] || '')
    : '';

  const [formData, setFormData] = useState({
    category: item.category,
    name: extractedBrand,
    itemType: extractedType,
    sku: item.sku || '',
    unit: item.unit || 'pc',
    piecesPerPack: String(item.piecesPerPack || ''),
    pricePerPiece: String(item.pricePerPiece || ''),
    sellPrice: String(item.sellPrice),
    costPrice: String(item.costPrice),
    minStock: String(item.minStock),
    currentStock: String(item.currentStock),
    nightSurchargeRs: String(item.nightSurchargePct || 0),
  });

  const [variants, setVariants] = useState<{ id?: string; name: string; piecesPerPack: string; sellPrice: string; currentStock: string }[]>(
    item.variants?.map(v => ({
      id: v.id,
      name: v.name,
      piecesPerPack: String(v.piecesPerPack || 1),
      sellPrice: String(v.sellPrice || 0),
      currentStock: String(v.currentStock)
    })) || []
  );

  const [loading, setLoading] = useState(false);
  const [isForSale, setIsForSale] = useState(true);

  const isCigaretteCategory = isCigCategory(formData.category);

  useEffect(() => {
    const catObj = categories.find(c => c.name === formData.category);
    if (catObj) {
      setIsForSale(catObj.type === 'sellable');
    } else {
      const isIng = ['Vegetables', 'Raw Materials', 'Packaging', 'Ingredients', 'Dairy'].includes(formData.category);
      setIsForSale(!isIng);
    }
  }, [formData.category, categories]);

  // Auto-calculate pack prices from per-piece price (cigarettes only)
  useEffect(() => {
    if (!isCigaretteCategory) return;
    const perPiece = Number(formData.pricePerPiece) || 0;
    if (perPiece > 0) {
      const piecesInPack = Number(formData.piecesPerPack) || 20;
      setFormData(prev => ({ ...prev, sellPrice: String(perPiece * piecesInPack) }));
      setVariants(prev => prev.map(v => ({
        ...v,
        sellPrice: String(perPiece * (Number(v.piecesPerPack) || 10))
      })));
    }
  }, [formData.pricePerPiece, formData.piecesPerPack, isCigaretteCategory]);

  const addVariant = () => {
    const perPiece = Number(formData.pricePerPiece) || 0;
    setVariants([...variants, { name: '', piecesPerPack: '10', sellPrice: String(perPiece * 10), currentStock: '0' }]);
  };

  const removeVariant = (index: number) => {
    setVariants(variants.filter((_, i) => i !== index));
  };

  const updateVariant = (index: number, field: string, value: string) => {
    const updated = [...variants];
    (updated[index] as any)[field] = value;
    if (field === 'piecesPerPack' && formData.pricePerPiece) {
      updated[index].sellPrice = String(Number(formData.pricePerPiece) * Number(value));
    }
    setVariants(updated);
  };

  const margin = formData.costPrice && formData.sellPrice
    ? Math.round(((Number(formData.sellPrice) - Number(formData.costPrice)) / Number(formData.costPrice)) * 100)
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.updateStockItem(item.id, {
        category: formData.category,
        name: formData.itemType ? `${formData.name} ${formData.itemType}` : formData.name,
        sku: formData.sku || undefined,
        unit: formData.unit,
        sellPrice: Number(formData.sellPrice),
        costPrice: Number(formData.costPrice),
        minStock: Number(formData.minStock),
        currentStock: Number(formData.currentStock),
        piecesPerPack: Number(formData.piecesPerPack) || undefined,
        nightSurchargePct: Number(formData.nightSurchargeRs) || 0,
        pricePerPiece: Number(formData.pricePerPiece) || undefined,
        variants: variants.map(v => ({
          name: v.name,
          sellPrice: Number(v.sellPrice),
          currentStock: Number(v.currentStock),
          piecesPerPack: Number(v.piecesPerPack)
        }))
      });
      success('Stock item updated successfully');
      onSuccess();
    } catch (err: any) {
      console.error('Failed to update stock item:', err);
      error(err.message || 'Failed to update stock item');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-slate-700 flex justify-between items-center sticky top-0 bg-slate-800 z-10">
          <h2 className="text-xl font-bold text-white">Edit: {item.name}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl">&times;</button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Row 1: Category + Name */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-slate-400 mb-1">Category *</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
              >
                {categoriesLoading ? (
                  <option>Loading...</option>
                ) : (
                  categories.map(cat => <option key={cat.id} value={cat.name}>{cat.name}</option>)
                )}
              </select>
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">
                {isCigaretteCategory ? 'Brand Name *' : 'Item Name *'}
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
                required
              />
            </div>
            {isCigaretteCategory && (
              <div>
                <label className="block text-sm text-slate-400 mb-1">Variety/Type</label>
                <input
                  type="text"
                  value={formData.itemType}
                  onChange={(e) => setFormData({ ...formData, itemType: e.target.value })}
                  className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
                  placeholder="Lights, Kings, Gold..."
                />
              </div>
            )}
            <div>
              <label className="block text-sm text-slate-400 mb-1">SKU</label>
              <input
                type="text"
                value={formData.sku}
                onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
              />
            </div>
          </div>

          {/* Row 2: Unit + Stock + Min Alert + Pieces Per Pack (cigarettes only) */}
          <div className={`grid gap-4 ${isCigaretteCategory ? 'grid-cols-4' : 'grid-cols-3'}`}>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Unit</label>
              <select
                value={formData.unit}
                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
              >
                <option value="pc">Pieces</option>
                <option value="pack">Packs</option>
                <option value="bottle">Bottles</option>
                <option value="can">Cans</option>
                <option value="kg">Kg</option>
                <option value="g">Grams</option>
                <option value="L">Litres</option>
                <option value="ml">ml</option>
                <option value="bunch">Bunch</option>
                <option value="cup">Cups</option>
                <option value="box">Box</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Current Stock</label>
              <input
                type="number"
                value={formData.currentStock}
                onChange={(e) => setFormData({ ...formData, currentStock: e.target.value })}
                className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Min Stock Alert</label>
              <input
                type="number"
                value={formData.minStock}
                onChange={(e) => setFormData({ ...formData, minStock: e.target.value })}
                className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
              />
            </div>
            {isCigaretteCategory && (
              <div>
                <label className="block text-sm text-slate-400 mb-1">Pieces Per Pack</label>
                <input
                  type="number"
                  value={formData.piecesPerPack}
                  onChange={(e) => setFormData({ ...formData, piecesPerPack: e.target.value })}
                  className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
                />
              </div>
            )}
          </div>

          {/* Row 3: Pricing */}
          {isForSale && (
            isCigaretteCategory ? (
              <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-xl p-4 space-y-3">
                <label className="block text-sm text-indigo-400 font-medium">💰 Pricing</label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Price Per Piece (₹)</label>
                    <input
                      type="number"
                      value={formData.pricePerPiece}
                      onChange={(e) => setFormData({ ...formData, pricePerPiece: e.target.value })}
                      className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5 text-xl font-bold"
                      placeholder="22"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Pack Price (auto-calculated)</label>
                    <div className="bg-slate-800 rounded-lg px-3 py-2.5 text-white font-semibold text-lg">
                      {formData.sellPrice ? `₹${formData.sellPrice}` : '—'}
                      <span className="text-xs text-slate-400 font-normal ml-1">for {formData.piecesPerPack} pieces</span>
                    </div>
                  </div>
                </div>
                {formData.pricePerPiece && formData.piecesPerPack && (
                  <div className="text-xs text-slate-400 bg-slate-800/50 rounded-lg px-3 py-2">
                    1 piece = ₹{formData.pricePerPiece} &nbsp;·&nbsp; 1 pack ({formData.piecesPerPack} pcs) = ₹{formData.sellPrice}
                    {Number(formData.nightSurchargeRs) > 0 && (
                      <span className="text-amber-400"> &nbsp;·&nbsp; Night: ₹{Number(formData.pricePerPiece) + Number(formData.nightSurchargeRs)}/piece</span>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-xl p-4">
                <label className="block text-sm text-indigo-400 mb-2 font-medium">💰 Sell Price (₹)</label>
                <input
                  type="number"
                  value={formData.sellPrice}
                  onChange={(e) => setFormData({ ...formData, sellPrice: e.target.value })}
                  className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5 text-xl font-bold"
                />
              </div>
            )
          )}

          {/* Row 4: Cost + Night Surcharge (cigarettes only) */}
          <div className={`grid gap-4 ${isCigaretteCategory && isForSale ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <div>
              <label className="block text-sm text-slate-400 mb-1">
                {isCigaretteCategory ? 'Cost per Pack (₹)' : 'Cost Price (₹)'}
              </label>
              <input
                type="number"
                value={formData.costPrice}
                onChange={(e) => setFormData({ ...formData, costPrice: e.target.value })}
                className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
              />
            </div>
            {isCigaretteCategory && isForSale && (
              <div>
                <label className="block text-sm text-slate-400 mb-1">Night Extra (₹/piece)</label>
                <input
                  type="number"
                  value={formData.nightSurchargeRs}
                  onChange={(e) => setFormData({ ...formData, nightSurchargeRs: e.target.value })}
                  className="w-full bg-slate-700 text-white rounded-lg px-3 py-2.5"
                />
                {Number(formData.nightSurchargeRs) > 0 && formData.pricePerPiece && (
                  <p className="text-xs text-amber-400 mt-1">Night: ₹{Number(formData.pricePerPiece) + Number(formData.nightSurchargeRs)}/pc</p>
                )}
              </div>
            )}
            <div className="flex items-end">
              {margin !== null && (
                <div className={`w-full rounded-lg px-3 py-2.5 text-center ${margin >= 30 ? 'bg-green-500/20 text-green-400' : margin >= 15 ? 'bg-amber-500/20 text-amber-400' : 'bg-red-500/20 text-red-400'}`}>
                  {margin}% margin
                </div>
              )}
            </div>
          </div>

          {/* Variants (cigarettes always show; others optional) */}
          {isForSale && (
            <div className="border border-slate-600 rounded-xl p-4">
              <div className="flex justify-between items-center mb-3">
                <div>
                  <h3 className="text-white font-medium">Variants</h3>
                  <p className="text-xs text-slate-500">
                    {isCigaretteCategory ? 'Pack sizes (10pc, 20pc)' : 'Optional: sizes or pack options'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addVariant}
                  className="text-sm text-indigo-400 hover:text-indigo-300"
                >
                  + Add Variant
                </button>
              </div>

              {variants.length > 0 && (
                <div className="grid grid-cols-5 gap-2 px-2 pb-2 text-[10px] uppercase font-bold text-slate-500">
                  <div className="col-span-1">Name</div>
                  <div>Qty/Pack</div>
                  <div>Price (₹)</div>
                  <div>Stock</div>
                  <div></div>
                </div>
              )}

              {variants.map((v, idx) => (
                <div key={idx} className="grid grid-cols-5 gap-2 mb-2 bg-slate-700/30 p-2 rounded items-center">
                  <input
                    value={v.name}
                    onChange={(e) => updateVariant(idx, 'name', e.target.value)}
                    className="bg-slate-700 text-white rounded px-2 py-1 text-sm col-span-1"
                    placeholder="Name"
                  />
                  <input
                    type="number"
                    value={v.piecesPerPack}
                    onChange={(e) => updateVariant(idx, 'piecesPerPack', e.target.value)}
                    className="bg-slate-700 text-white rounded px-2 py-1 text-sm"
                    placeholder="Qty"
                  />
                  <input
                    type="number"
                    value={v.sellPrice}
                    onChange={(e) => updateVariant(idx, 'sellPrice', e.target.value)}
                    className="bg-slate-700 text-white rounded px-2 py-1 text-sm"
                    placeholder="Price"
                  />
                  <input
                    type="number"
                    value={v.currentStock}
                    onChange={(e) => updateVariant(idx, 'currentStock', e.target.value)}
                    className="bg-slate-700 text-white rounded px-2 py-1 text-sm"
                    placeholder="Stock"
                  />
                  <button type="button" onClick={() => removeVariant(idx)} className="text-red-400 hover:text-red-300 text-sm">✕</button>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-3 bg-slate-700 text-white rounded-lg">Cancel</button>
            <button type="submit" disabled={loading} className="flex-1 px-4 py-3 bg-indigo-600 text-white rounded-lg font-bold">
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ====================
// RESTOCK MODAL
// ====================

function RestockModal({ item, onClose, onSuccess }: { item: StockItem; onClose: () => void; onSuccess: () => void }) {
  const { success, error } = useToastActions();
  const [quantity, setQuantity] = useState('');
  const [selectedVariant, setSelectedVariant] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.restockItem({
        stockItemId: item.id,
        variantId: selectedVariant || undefined,
        quantity: Number(quantity),
        notes: notes || 'Restock',
      });
      success('Restocked successfully');
      onSuccess();
    } catch (err: any) {
      error(err.message || 'Failed to restock');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800 rounded-2xl w-full max-w-md">
        <div className="p-6 border-b border-slate-700 flex justify-between items-center">
          <h2 className="text-xl font-bold text-white">Restock: {item.name}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl">&times;</button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {item.variants && item.variants.length > 0 && (
            <div>
              <label className="block text-sm text-slate-400 mb-1">Variant</label>
              <select
                value={selectedVariant}
                onChange={(e) => setSelectedVariant(e.target.value)}
                className="w-full bg-slate-700 text-white rounded-lg px-3 py-2"
              >
                <option value="">Main Item</option>
                {item.variants.map(v => (
                  <option key={v.id} value={v.id}>{v.name} (Current: {v.currentStock})</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm text-slate-400 mb-1">Quantity to Add *</label>
            <input
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full bg-slate-700 text-white rounded-lg px-3 py-2 text-lg"
              placeholder="10"
              min="1"
              required
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm text-slate-400 mb-1">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-slate-700 text-white rounded-lg px-3 py-2"
              placeholder="Weekly restock"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-3 bg-slate-700 text-white rounded-lg">Cancel</button>
            <button type="submit" disabled={loading} className="flex-1 px-4 py-3 bg-indigo-600 text-white rounded-lg disabled:opacity-50">
              {loading ? 'Adding...' : '+ Add Stock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ====================
// IMPORT MODAL
// ====================

function ImportModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const { success: showSuccess, error: showError } = useToastActions();
  const [csvText, setCsvText] = useState('');
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<any[]>([]);

  const parseCSV = (text: string) => {
    const lines = text.trim().split('\n');
    if (lines.length < 2) return [];
    const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
    return lines.slice(1).map(line => {
      const values = line.split(',');
      const obj: any = {};
      headers.forEach((h, i) => obj[h] = values[i]?.trim() || '');
      return obj;
    });
  };

  const handlePreview = () => {
    const items = parseCSV(csvText);
    setPreview(items.slice(0, 5));
  };

  const handleImport = async () => {
    setLoading(true);
    const items = parseCSV(csvText);
    let success = 0;
    for (const item of items) {
      try {
        await api.createStockItem({
          category: item.category || 'Other',
          name: item.name,
          sku: item.sku,
          sellPrice: Number(item.price || item.sellprice) || 0,
          costPrice: Number(item.cost || item.costprice) || 0,
          currentStock: Number(item.stock || item.currentstock) || 0,
        });
        success++;
      } catch (e) {
        console.error('Failed to import:', item.name);
      }
    }
    showSuccess(`Imported ${success} of ${items.length} items`);
    setLoading(false);
    onSuccess();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800 rounded-2xl w-full max-w-2xl">
        <div className="p-6 border-b border-slate-700 flex justify-between items-center">
          <h2 className="text-xl font-bold text-white">Import from CSV</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl">&times;</button>
        </div>

        <div className="p-6 space-y-4">
          <div className="bg-slate-700/50 rounded-lg p-3 text-sm text-slate-400">
            <p className="font-medium text-white mb-1">CSV Format:</p>
            <code className="text-xs">name,category,sku,stock,price,cost</code><br />
            <code className="text-xs">Marlboro Gold,Cigarettes,MAR-01,50,150,100</code>
          </div>

          <textarea
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full h-40 bg-slate-700 text-white rounded-lg px-3 py-2 font-mono text-sm"
            placeholder="Paste CSV content here..."
          />

          {preview.length > 0 && (
            <div className="bg-slate-700/50 rounded-lg p-3">
              <p className="text-sm text-slate-400 mb-2">Preview ({preview.length} items):</p>
              {preview.map((p, i) => (
                <div key={i} className="text-sm text-white">{p.name} - {p.category} - ₹{p.price}</div>
              ))}
            </div>
          )}

          <div className="flex gap-3">
            <button onClick={handlePreview} className="px-4 py-2 bg-slate-700 text-white rounded-lg">Preview</button>
            <button onClick={onClose} className="px-4 py-2 bg-slate-700 text-white rounded-lg">Cancel</button>
            <button
              onClick={handleImport}
              disabled={loading || !csvText}
              className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg disabled:opacity-50"
            >
              {loading ? 'Importing...' : 'Import All'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ====================
// WASTE TAB
// ====================

const WASTE_REASONS_FILTER = ['Expired', 'Damaged', 'Spilled', 'Quality Issue', 'Overproduction', 'Other'];

function WasteTab({ stockItems, onLogWaste }: { stockItems: StockItem[]; onLogWaste: () => void }) {
  const WASTE_PAGE_SIZE = 30;
  const [wasteData, setWasteData] = useState<Page<WastageLog> | null>(null);
  // Keep all entries for thisWeekCount metric (unaffected by page)
  const [allEntries, setAllEntries] = useState<WastageLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState<'today' | 'week' | 'month' | 'all'>('month');
  const [reasonFilter, setReasonFilter] = useState<string>('all');
  const [wastePage, setWastePage] = useState(1);

  const costMap = useMemo(() => {
    const map: Record<string, number> = {};
    stockItems.forEach(i => { map[i.id] = i.costPrice || 0; });
    return map;
  }, [stockItems]);

  // Convert dateFilter toggle to ISO date strings for server-side filtering
  const { startDate, endDate } = useMemo(() => {
    const now = new Date();
    if (dateFilter === 'today') {
      const today = now.toISOString().split('T')[0];
      return { startDate: today, endDate: today };
    } else if (dateFilter === 'week') {
      const sevenDaysAgo = new Date(now);
      sevenDaysAgo.setDate(now.getDate() - 7);
      return { startDate: sevenDaysAgo.toISOString().split('T')[0], endDate: now.toISOString().split('T')[0] };
    } else if (dateFilter === 'month') {
      const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      return { startDate: firstOfMonth.toISOString().split('T')[0], endDate: now.toISOString().split('T')[0] };
    }
    return { startDate: undefined, endDate: undefined };
  }, [dateFilter]);

  const loadWasteLog = useCallback(async () => {
    try {
      setLoading(true);
      const result = await api.getWastageLogPaged({
        startDate,
        endDate,
        page: wastePage,
        pageSize: WASTE_PAGE_SIZE,
      });
      setWasteData(result);
    } catch (err) {
      console.error('Failed to load waste log', err);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, wastePage]);

  useEffect(() => {
    loadWasteLog();
  }, [loadWasteLog]);

  // Load all entries once for thisWeekCount summary metric
  useEffect(() => {
    api.getWastageLog()
      .then(setAllEntries)
      .catch(() => setAllEntries([]));
  }, []);

  // Reset page when date filter changes
  useEffect(() => {
    setWastePage(1);
  }, [dateFilter]);

  // Client-side reason filter on current page items
  const displayedEntries = useMemo(() => {
    const items = wasteData?.items ?? [];
    return reasonFilter === 'all'
      ? items
      : items.filter(e => e.reason.toLowerCase().includes(reasonFilter.toLowerCase()));
  }, [wasteData, reasonFilter]);

  // Summary metrics computed from current page (server already filtered by date)
  const totalWasteValue = useMemo(() => {
    return displayedEntries.reduce((sum, e) => sum + e.quantity * (costMap[e.stockItemId] || 0), 0);
  }, [displayedEntries, costMap]);

  const topWastedItem = useMemo(() => {
    const grouped: Record<string, number> = {};
    displayedEntries.forEach(e => {
      grouped[e.itemName] = (grouped[e.itemName] || 0) + e.quantity;
    });
    const sorted = Object.entries(grouped).sort((a, b) => b[1] - a[1]);
    return sorted.length > 0 ? sorted[0][0] : null;
  }, [displayedEntries]);

  const thisWeekCount = useMemo(() => {
    const now = new Date();
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(now.getDate() - 7);
    return allEntries.filter(e => new Date(e.date) >= sevenDaysAgo).length;
  }, [allEntries]);

  if (loading && !wasteData) {
    return <div className="p-12 text-center text-slate-400">Loading waste log...</div>;
  }

  return (
    <div>
      {/* Tab header with Log Waste button */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-lg font-semibold text-white">Waste Log</h2>
        <button
          onClick={onLogWaste}
          className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 flex items-center gap-2 text-sm font-medium"
        >
          + Log Waste
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-orange-500/10 border border-orange-500/30 rounded-xl p-4">
          <p className="text-orange-400 text-xs font-medium uppercase">This Month Waste Value</p>
          <p className="text-2xl font-bold text-white mt-1">₹{totalWasteValue.toFixed(0)}</p>
        </div>
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4">
          <p className="text-red-400 text-xs font-medium uppercase">Top Wasted Item</p>
          <p className="text-xl font-bold text-white mt-1 truncate">{topWastedItem || '—'}</p>
        </div>
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4">
          <p className="text-amber-400 text-xs font-medium uppercase">This Week</p>
          <p className="text-2xl font-bold text-white mt-1">{thisWeekCount} entries</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 mb-6">
        {/* Date Filter */}
        <div className="flex gap-2">
          {(['today', 'week', 'month', 'all'] as const).map(f => (
            <button
              key={f}
              onClick={() => setDateFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                dateFilter === f
                  ? 'bg-orange-600 text-white'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {f === 'today' ? 'Today' : f === 'week' ? 'Week' : f === 'month' ? 'Month' : 'All'}
            </button>
          ))}
        </div>

        {/* Reason Filter */}
        <select
          value={reasonFilter}
          onChange={e => setReasonFilter(e.target.value)}
          className="bg-slate-800 border border-slate-700 text-slate-300 rounded-lg px-3 py-1.5 text-sm focus:border-orange-500 focus:outline-none"
        >
          <option value="all">All Reasons</option>
          {WASTE_REASONS_FILTER.map(r => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </div>

      {/* Table or Empty State */}
      {loading ? (
        <div className="p-8 text-center text-slate-400">Loading...</div>
      ) : displayedEntries.length === 0 ? (
        <div className="p-12 text-center bg-slate-800 rounded-xl">
          <div className="text-6xl mb-4">🗑️</div>
          <h3 className="text-xl font-medium text-white">No waste recorded</h3>
          <p className="text-slate-400 mb-6">Record spoiled, expired, or damaged inventory items</p>
          <button
            onClick={onLogWaste}
            className="px-6 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 font-medium"
          >
            + Log Waste Entry
          </button>
        </div>
      ) : (
        <div className="bg-slate-800 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-3 text-left text-slate-400 text-sm">Item</th>
                <th className="px-4 py-3 text-left text-slate-400 text-sm">Qty</th>
                <th className="px-4 py-3 text-left text-slate-400 text-sm">Reason</th>
                <th className="px-4 py-3 text-left text-slate-400 text-sm">Date</th>
                <th className="px-4 py-3 text-right text-slate-400 text-sm">Est. Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700">
              {displayedEntries.map(e => (
                <tr key={e.id} className="hover:bg-slate-750">
                  <td className="px-4 py-3 text-white font-medium">{e.itemName}</td>
                  <td className="px-4 py-3 text-red-400">-{e.quantity} {e.unit}</td>
                  <td className="px-4 py-3 text-slate-300 text-sm">{e.reason}</td>
                  <td className="px-4 py-3 text-slate-400 text-sm">
                    {new Date(e.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </td>
                  <td className="px-4 py-3 text-right text-orange-400 text-sm">
                    {costMap[e.stockItemId] ? `₹${(e.quantity * costMap[e.stockItemId]).toFixed(0)}` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-4">
            <Pagination
              page={wasteData?.page ?? 1}
              totalPages={wasteData?.totalPages ?? 0}
              total={wasteData?.total ?? 0}
              pageSize={WASTE_PAGE_SIZE}
              onPageChange={setWastePage}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ====================
// STOCK HISTORY TAB
// ====================

function StockHistoryTab() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    loadHistory(selectedDate);
  }, [selectedDate]);

  const loadHistory = async (date: string) => {
    setLoading(true);
    try {
      const report = await api.getInventoryReport(date);
      setTransactions(report.transactions || []);
    } catch (err) {
      console.error('Failed to load history');
    } finally {
      setLoading(false);
    }
  };

  const typeIcons: Record<string, string> = {
    purchase: '📦',
    sale: '🛒',
    adjustment: '🔧',
    wastage: '🗑️',
  };

  return (
    <div className="bg-slate-800 rounded-xl overflow-hidden">
      {/* Date picker */}
      <div className="p-4 border-b border-slate-700 flex items-center gap-3">
        <label className="text-slate-400 text-sm font-medium">Date</label>
        <input
          type="date"
          value={selectedDate}
          max={new Date().toISOString().split('T')[0]}
          onChange={e => setSelectedDate(e.target.value)}
          className="bg-slate-700 text-white rounded-lg px-3 py-1.5 text-sm border border-slate-600 focus:outline-none focus:border-indigo-500"
        />
        <span className="text-slate-500 text-sm">{transactions.length} record{transactions.length !== 1 ? 's' : ''}</span>
      </div>
      {loading ? (
        <div className="p-12 text-center text-slate-400">Loading history...</div>
      ) : transactions.length === 0 ? (
        <div className="p-12 text-center">
          <div className="text-6xl mb-4">📜</div>
          <h3 className="text-xl font-medium text-white">No transactions yet</h3>
          <p className="text-slate-400">Stock movements will appear here</p>
        </div>
      ) : (
        <div className="divide-y divide-slate-700">
          {transactions.map((t, i) => {
            const dt = new Date(t.createdAt);
            const dateStr = dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
            const timeStr = dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
            const hasStockDetail = t.previousStock != null && t.newStock != null;
            return (
              <div key={i} className="p-4 hover:bg-slate-750">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <span className="text-2xl mt-0.5 shrink-0">{typeIcons[t.type] || '📝'}</span>
                    <div className="min-w-0">
                      <p className="text-white font-semibold truncate">{t.itemName || 'Unknown Item'}</p>
                      <p className="text-xs text-slate-400 capitalize mt-0.5">{t.type}{t.notes ? ` — ${t.notes}` : ''}</p>
                      {hasStockDetail && (
                        <div className="mt-1.5 flex items-center gap-2 text-sm">
                          <span className="text-slate-400 font-mono">{t.previousStock} {t.unit || 'pc'}</span>
                          <span className="text-slate-500">→</span>
                          <span className="text-white font-mono font-bold">{t.newStock} {t.unit || 'pc'}</span>
                          <span className={`ml-1 font-bold ${t.quantity > 0 ? 'text-green-400' : 'text-red-400'}`}>
                            ({t.quantity > 0 ? '+' : ''}{t.quantity})
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    {!hasStockDetail && (
                      <p className={`font-bold text-sm ${t.quantity > 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {t.quantity > 0 ? '+' : ''}{t.quantity}
                      </p>
                    )}
                    <p className="text-xs text-slate-400 font-medium">{timeStr}</p>
                    <p className="text-xs text-slate-500">{dateStr}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ====================
// WASTE LOG MODAL
// ====================

const WASTE_REASONS = ['Expired', 'Damaged', 'Spilled', 'Quality Issue', 'Overproduction', 'Other'];

function WasteLogModal({ items, onClose, onSuccess }: { items: StockItem[]; onClose: () => void; onSuccess: () => void }) {
  const { success, error } = useToastActions();
  const [selectedItemId, setSelectedItemId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState(WASTE_REASONS[0]);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  const sortedItems = [...items].sort((a, b) => a.name.localeCompare(b.name));
  const selectedItem = sortedItems.find(i => i.id === selectedItemId) || null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItemId) { error('Please select an item'); return; }
    if (!quantity || Number(quantity) <= 0) { error('Please enter a valid quantity'); return; }

    setLoading(true);
    try {
      const stored = localStorage.getItem('maa_user');
      const user = stored ? JSON.parse(stored) : {};
      const fullReason = reason + (notes.trim() ? ': ' + notes.trim() : '');

      await api.logWastage({
        stockItemId: selectedItemId,
        quantity: Number(quantity),
        reason: fullReason,
        staffId: user.id,
        outletId: user.outletId,
      });

      success('Waste logged successfully');
      onSuccess();
    } catch (err: any) {
      error(err.message || 'Failed to log waste');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800 rounded-2xl w-full max-w-lg">
        <div className="p-6 border-b border-slate-700 flex justify-between items-center">
          <h2 className="text-xl font-bold text-white">🗑️ Log Waste</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl">&times;</button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm text-slate-400 mb-1">Item *</label>
            <select
              value={selectedItemId}
              onChange={(e) => { setSelectedItemId(e.target.value); setQuantity(''); }}
              className="w-full bg-slate-700 text-white rounded-lg px-3 py-2"
              required
              autoFocus
            >
              <option value="">Select an item...</option>
              {sortedItems.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.currentStock} {item.unit})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm text-slate-400 mb-1">
              Quantity Wasted *{selectedItem ? ` (${selectedItem.unit})` : ''}
            </label>
            <input
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full bg-slate-700 text-white rounded-lg px-3 py-2 text-lg"
              placeholder={selectedItem ? `Max: ${selectedItem.currentStock}` : '0'}
              min="0.01"
              step="any"
              required
            />
            {selectedItem && Number(quantity) > selectedItem.currentStock && (
              <p className="text-orange-400 text-xs mt-1">Warning: quantity exceeds current stock ({selectedItem.currentStock} {selectedItem.unit})</p>
            )}
          </div>

          <div>
            <label className="block text-sm text-slate-400 mb-1">Reason *</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-slate-700 text-white rounded-lg px-3 py-2"
              required
            >
              {WASTE_REASONS.map(r => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm text-slate-400 mb-1">Notes (optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-slate-700 text-white rounded-lg px-3 py-2 resize-none"
              placeholder="Additional details..."
              rows={2}
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-3 bg-slate-700 text-white rounded-lg hover:bg-slate-600">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:opacity-50"
            >
              {loading ? 'Logging...' : '🗑️ Log Waste'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
