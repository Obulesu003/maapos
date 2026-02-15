'use client';

import { useState } from 'react';
import { ArrowUpDown } from 'lucide-react';

interface TopProduct {
  product_id: string;
  product_name: string;
  quantity_sold: number;
  total_revenue: number;
}

interface TopProductsTableProps {
  products: TopProduct[];
  title?: string;
}

type SortField = 'quantity_sold' | 'total_revenue';

export default function TopProductsTable({ products, title = 'Top Products' }: TopProductsTableProps) {
  const [sortBy, setSortBy] = useState<SortField>('quantity_sold');

  const sorted = [...products].sort((a, b) => b[sortBy] - a[sortBy]);

  if (products.length === 0) {
    return (
      <div className="bg-slate-800/50 border border-white/5 rounded-xl p-6 text-center">
        <p className="text-slate-400 text-sm">{title}</p>
        <p className="text-slate-500 text-xs mt-1">No data available</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-800/50 border border-white/5 rounded-xl overflow-hidden">
      <div className="p-4 border-b border-white/5">
        <h3 className="text-white font-medium text-sm">{title}</h3>
      </div>
      <table className="w-full">
        <thead>
          <tr className="border-b border-white/5">
            <th className="text-left text-slate-400 text-xs font-medium py-2 px-4 w-10">#</th>
            <th className="text-left text-slate-400 text-xs font-medium py-2 px-4">Product</th>
            <th className="text-right py-2 px-4">
              <button
                onClick={() => setSortBy('quantity_sold')}
                className={`flex items-center gap-1 ml-auto text-xs font-medium ${sortBy === 'quantity_sold' ? 'text-indigo-400' : 'text-slate-400 hover:text-white'}`}
              >
                Qty Sold
                <ArrowUpDown className="w-3 h-3" />
              </button>
            </th>
            <th className="text-right py-2 px-4">
              <button
                onClick={() => setSortBy('total_revenue')}
                className={`flex items-center gap-1 ml-auto text-xs font-medium ${sortBy === 'total_revenue' ? 'text-indigo-400' : 'text-slate-400 hover:text-white'}`}
              >
                Revenue
                <ArrowUpDown className="w-3 h-3" />
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((product, index) => (
            <tr key={product.product_id} className="border-b border-white/5 last:border-0 hover:bg-white/5 transition-colors">
              <td className="py-2.5 px-4">
                <span className={`text-xs font-bold ${index < 3 ? 'text-indigo-400' : 'text-slate-500'}`}>
                  {index + 1}
                </span>
              </td>
              <td className="py-2.5 px-4">
                <span className="text-white text-sm">{product.product_name}</span>
              </td>
              <td className="py-2.5 px-4 text-right">
                <span className="text-slate-300 text-sm font-medium">{product.quantity_sold}</span>
              </td>
              <td className="py-2.5 px-4 text-right">
                <span className="text-emerald-400 text-sm font-medium">₹{product.total_revenue.toLocaleString('en-IN')}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
