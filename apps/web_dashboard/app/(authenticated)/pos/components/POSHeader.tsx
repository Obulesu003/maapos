'use client';

import { Store, Utensils, ShoppingBag, Armchair, User, UserPlus, LogOut, X, Moon } from 'lucide-react';
import type { Table, Customer } from '../../../lib/api';
import { useCartStore } from '../../../lib/stores/cart';

function NightPricingBadge() {
  const isNightTime = useCartStore((s) => s.isNightTime);
  const setNightTime = useCartStore((s) => s.setNightTime);

  return (
    <button
      onClick={() => setNightTime(!isNightTime)}
      title={isNightTime ? 'Night pricing ON — click to disable' : 'Night pricing OFF — click to enable'}
      className={`flex items-center gap-2 border rounded-lg px-3 py-1.5 transition-all ${
        isNightTime
          ? 'bg-purple-500/20 border-purple-500/50 animate-pulse'
          : 'bg-slate-900/50 border-white/10 hover:border-purple-500/50 hover:bg-purple-500/10'
      }`}
    >
      <Moon className={`w-4 h-4 ${isNightTime ? 'text-purple-400' : 'text-slate-400'}`} />
      <span className={`text-xs font-medium hidden sm:inline ${isNightTime ? 'text-purple-400' : 'text-slate-500'}`}>
        {isNightTime ? 'Night Rate' : 'Night Off'}
      </span>
    </button>
  );
}

interface POSHeaderProps {
  tables: Table[];
  orderType: 'dine_in' | 'takeaway' | 'delivery';
  selectedTable: Table | null;
  selectedCustomer: Customer | null;
  error: string | null;
  onSetOrderType: (type: 'dine_in' | 'takeaway' | 'delivery') => void;
  onSetSelectedTable: (table: Table | null) => void;
  onSetShowCustomerDialog: (show: boolean) => void;
  onClearCustomer: () => void;
  onSetError: (error: string | null) => void;
  onLogout: () => void;
}

export default function POSHeader({
  tables,
  orderType,
  selectedTable,
  selectedCustomer,
  error,
  onSetOrderType,
  onSetSelectedTable,
  onSetShowCustomerDialog,
  onClearCustomer,
  onSetError,
  onLogout,
}: POSHeaderProps) {
  return (
    <header className="mx-2 mt-1 mb-1 md:mx-3 md:mt-2 bg-white/5 backdrop-blur-xl border border-white/10 rounded-xl h-14 md:h-14 flex items-center justify-between px-3 md:px-4 shrink-0 shadow-lg relative z-20 gap-3 overflow-x-auto scrollbar-hide">
      <div className="flex items-center gap-2 md:gap-4 shrink-0">
        <h1 className="text-base md:text-lg font-bold text-white flex items-center gap-2 font-display shrink-0">
          <div className="p-1.5 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg shadow-lg shadow-indigo-500/20">
            <Store className="w-4 h-4 text-white" />
          </div>
          <span className="bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400 hidden sm:inline">MAA POS</span>
        </h1>

        <div className="flex bg-slate-900/50 p-1 rounded-lg border border-white/5 shrink-0">
          <button
            onClick={() => onSetOrderType('dine_in')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-300 min-h-[36px] ${orderType === 'dine_in' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
            title="Dine In"
          >
            <Utensils className="w-4 h-4" />
            <span className="hidden sm:inline">Dine In</span>
          </button>
          <button
            onClick={() => onSetOrderType('takeaway')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-300 min-h-[36px] ${orderType === 'takeaway' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
            title="Takeaway"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="hidden sm:inline">Takeaway</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 md:gap-3 shrink-0">
        <NightPricingBadge />

        {orderType === 'dine_in' && (
          <div className="relative group">
            <select
              value={selectedTable?.id || ''}
              onChange={(e) => onSetSelectedTable(tables.find(t => t.id === e.target.value) || null)}
              className="appearance-none bg-slate-900/50 border border-white/10 rounded-lg px-2 md:px-3 py-1.5 pl-8 md:pl-9 text-white text-xs focus:ring-1 focus:ring-indigo-500 focus:border-transparent transition-all hover:bg-slate-900/80 cursor-pointer w-9 md:w-auto overflow-hidden text-transparent md:text-white focus:text-white"
              title="Select Table"
            >
              <option value="">Table</option>
              {tables.filter(t => t.status === 'free').map(table => (
                <option key={table.id} value={table.id} className="text-black">Table {table.number}</option>
              ))}
            </select>
            <Armchair className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-4 h-4" />
            {selectedTable && (
              <span className="md:hidden absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-indigo-400 bg-slate-900 rounded px-1 pointer-events-none">{selectedTable.number}</span>
            )}
          </div>
        )}

        <div className="flex items-center bg-slate-900/50 border border-white/10 rounded-lg overflow-hidden hover:border-indigo-500 transition-colors group">
          <button
            onClick={() => onSetShowCustomerDialog(true)}
            className="flex items-center gap-2 px-3 py-1.5 text-white hover:bg-white/5 transition-colors text-xs"
            title={selectedCustomer ? selectedCustomer.name : 'Add Customer'}
          >
            {selectedCustomer ? <User className="w-4 h-4 text-indigo-400" /> : <UserPlus className="w-4 h-4 text-slate-400 group-hover:text-white" />}
            {selectedCustomer ? (
              <span className="text-indigo-300 font-bold max-w-[80px] truncate hidden sm:inline">{selectedCustomer.name}</span>
            ) : (
              <span className="text-slate-300 group-hover:text-white hidden sm:inline">Add User</span>
            )}
          </button>
          {selectedCustomer && (
            <button
              onClick={(e) => { e.stopPropagation(); onClearCustomer(); }}
              className="px-2 py-1.5 hover:bg-red-500/20 text-slate-400 hover:text-red-400 border-l border-white/10 transition-colors"
              title="Remove Customer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <button
          onClick={onLogout}
          className="h-8 w-8 flex items-center justify-center bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg hover:bg-red-600 hover:text-white hover:shadow-lg hover:shadow-red-600/30 transition-all duration-300"
          title="Logout"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>

      {error && (
        <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 p-3 bg-red-500/10 border border-red-500/20 backdrop-blur-md rounded-xl text-red-200 text-sm flex items-center gap-2 shadow-xl animate-in fade-in slide-in-from-top-2 z-50 whitespace-nowrap">
          <X className="w-4 h-4" />
          {error}
          <button onClick={() => onSetError(null)} className="ml-2 hover:bg-red-500/20 rounded p-0.5 transition-colors">
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
    </header>
  );
}
