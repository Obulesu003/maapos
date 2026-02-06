'use client';

import { useState, useEffect } from 'react';
import { getTables, updateTableStatus, Table, TableStatus } from '../lib/api';

export default function TablesPage() {
  const [tables, setTables] = useState<Table[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'floor'>('grid');

  useEffect(() => {
    loadTables();
  }, []);

  async function loadTables() {
    try {
      setIsLoading(true);
      const data = await getTables();
      setTables(data);
    } catch (error) {
      console.error('Failed to load tables:', error);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleStatusChange(tableId: string, status: TableStatus) {
    try {
      await updateTableStatus(tableId, status);
      setTables(tables.map(t => 
        t.id === tableId ? { ...t, status } : t
      ));
      setSelectedTable(null);
    } catch (error) {
      console.error('Failed to update table status:', error);
    }
  }

  function getStatusColor(status: TableStatus) {
    switch (status) {
      case 'free': return 'bg-emerald-500/20 border-emerald-500 text-emerald-400';
      case 'occupied': return 'bg-red-500/20 border-red-500 text-red-400';
      case 'reserved': return 'bg-amber-500/20 border-amber-500 text-amber-400';
      case 'dirty': return 'bg-slate-500/20 border-slate-500 text-slate-400';
      default: return 'bg-slate-800 border-slate-700 text-slate-400';
    }
  }

  function getStatusIcon(status: TableStatus) {
    switch (status) {
      case 'free': return '✅';
      case 'occupied': return '🍽️';
      case 'reserved': return '📅';
      case 'dirty': return '🧹';
      default: return '🪑';
    }
  }

  // Group tables by section
  const tablesBySection = tables.reduce((acc, table) => {
    const section = table.section || 'Main';
    if (!acc[section]) acc[section] = [];
    acc[section].push(table);
    return acc;
  }, {} as Record<string, Table[]>);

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
          <h1 className="text-3xl font-bold text-white">Table Management</h1>
          <p className="text-slate-400 mt-1">
            {tables.filter(t => t.status === 'free').length} of {tables.length} tables available
          </p>
        </div>

        {/* View Toggle */}
        <div className="flex bg-slate-800 rounded-lg p-1">
          <button
            onClick={() => setViewMode('grid')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              viewMode === 'grid'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Grid View
          </button>
          <button
            onClick={() => setViewMode('floor')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              viewMode === 'floor'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Floor Plan
          </button>
        </div>
      </div>

      {/* Status Legend */}
      <div className="flex gap-4 mb-6">
        {(['free', 'occupied', 'reserved', 'dirty'] as TableStatus[]).map(status => (
          <div key={status} className="flex items-center gap-2">
            <span className={`w-4 h-4 rounded-full ${
              status === 'free' ? 'bg-emerald-500' :
              status === 'occupied' ? 'bg-red-500' :
              status === 'reserved' ? 'bg-amber-500' :
              'bg-slate-500'
            }`}></span>
            <span className="text-sm text-slate-400 capitalize">{status}</span>
          </div>
        ))}
      </div>

      {/* Tables Grid */}
      {viewMode === 'grid' ? (
        <div className="space-y-8">
          {Object.entries(tablesBySection).map(([section, sectionTables]) => (
            <div key={section}>
              <h2 className="text-lg font-semibold text-white mb-4">{section} Section</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {sectionTables.map(table => (
                  <button
                    key={table.id}
                    onClick={() => setSelectedTable(table)}
                    className={`aspect-square rounded-xl border-2 p-4 flex flex-col items-center justify-center transition-all hover:scale-105 ${getStatusColor(table.status)}`}
                  >
                    <span className="text-3xl mb-2">{getStatusIcon(table.status)}</span>
                    <span className="text-2xl font-bold">{table.number}</span>
                    <span className="text-xs mt-1 opacity-75">Cap: {table.capacity}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Floor Plan View */
        <div className="relative bg-slate-900 rounded-2xl border border-slate-800 aspect-video min-h-[500px]">
          {tables.map(table => (
            <button
              key={table.id}
              onClick={() => setSelectedTable(table)}
              style={{
                left: `${(table.posX || Math.random() * 80 + 10)}%`,
                top: `${(table.posY || Math.random() * 80 + 10)}%`,
              }}
              className={`absolute transform -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-xl border-2 flex flex-col items-center justify-center transition-all hover:scale-110 ${getStatusColor(table.status)}`}
            >
              <span className="text-lg font-bold">{table.number}</span>
              <span className="text-xs">{table.capacity}p</span>
            </button>
          ))}
        </div>
      )}

      {/* Table Actions Modal */}
      {selectedTable && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-slate-800 shadow-xl">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                Table {selectedTable.number}
              </h2>
              <button 
                onClick={() => setSelectedTable(null)} 
                className="text-slate-500 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="p-4">
              <div className="text-center mb-6">
                <div className={`inline-flex w-20 h-20 rounded-xl border-2 items-center justify-center ${getStatusColor(selectedTable.status)}`}>
                  <span className="text-4xl">{getStatusIcon(selectedTable.status)}</span>
                </div>
                <p className="mt-2 text-slate-400">
                  Capacity: {selectedTable.capacity} | Status: <span className="capitalize">{selectedTable.status}</span>
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-sm text-slate-500 mb-2">Change Status:</p>
                <div className="grid grid-cols-2 gap-2">
                  {(['free', 'occupied', 'reserved', 'dirty'] as TableStatus[]).map(status => (
                    <button
                      key={status}
                      onClick={() => handleStatusChange(selectedTable.id, status)}
                      disabled={selectedTable.status === status}
                      className={`py-3 rounded-lg font-medium capitalize transition-all flex items-center justify-center gap-2 ${
                        selectedTable.status === status
                          ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
                          : 'bg-slate-800 text-white hover:bg-slate-700'
                      }`}
                    >
                      {getStatusIcon(status)} {status}
                    </button>
                  ))}
                </div>
              </div>

              {selectedTable.status === 'occupied' && (
                <div className="mt-4 space-y-2">
                  <button
                    onClick={() => window.location.href = `/pos?table=${selectedTable.id}`}
                    className="w-full py-3 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500"
                  >
                    View Order
                  </button>
                  <button
                    onClick={() => alert('Transfer Table - Coming Soon')}
                    className="w-full py-3 bg-slate-800 rounded-lg text-white font-medium hover:bg-slate-700"
                  >
                    Transfer Table
                  </button>
                </div>
              )}

              {selectedTable.status === 'free' && (
                <button
                  onClick={() => window.location.href = `/pos?table=${selectedTable.id}`}
                  className="w-full mt-4 py-3 bg-emerald-600 rounded-lg text-white font-medium hover:bg-emerald-500"
                >
                  Start New Order
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
