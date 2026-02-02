"use client";

import React from 'react';
import { ArrowUpRight, ArrowDownRight, AlertTriangle } from 'lucide-react';

export default function FoodCosting() {
  // Mock Data
  const report = [
    { id: 1, item: "Veg Burger", sellPrice: 120, foodCost: 35, profit: 85, margin: 70.8, status: "Healthy" },
    { id: 2, item: "Cheese Pizza", sellPrice: 250, foodCost: 90, profit: 160, margin: 64.0, status: "Healthy" },
    { id: 3, item: "Avocado Toast", sellPrice: 280, foodCost: 180, profit: 100, margin: 35.7, status: "Critical" },
    { id: 4, item: "Coke", sellPrice: 40, foodCost: 15, profit: 25, margin: 62.5, status: "Healthy" },
  ];

  return (
    <div className="min-h-screen bg-slate-900 text-white p-8 font-sans">
      <div className="max-w-7xl mx-auto">
        
        <div className="mb-8">
          <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-amber-400 to-orange-400">
            Food Costing Report
          </h1>
          <p className="text-slate-400 mt-1">Analyze profitability and potential revenue leakage per item.</p>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="p-6 rounded-2xl bg-slate-800 border border-slate-700">
            <p className="text-slate-400 text-sm">Overall Food Cost</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-3xl font-bold text-white">28.5%</span>
              <span className="text-emerald-400 text-sm flex items-center"><ArrowDownRight size={16}/> 1.2%</span>
            </div>
          </div>
          <div className="p-6 rounded-2xl bg-slate-800 border border-slate-700">
            <p className="text-slate-400 text-sm">Gross Profit</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-3xl font-bold text-white">71.5%</span>
              <span className="text-emerald-400 text-sm flex items-center"><ArrowUpRight size={16}/> 1.2%</span>
            </div>
          </div>
          <div className="p-6 rounded-2xl bg-slate-800 border border-slate-700">
            <p className="text-slate-400 text-sm">Variance (Wastage)</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-3xl font-bold text-rose-400">4.2%</span>
              <span className="text-rose-400 text-sm flex items-center"><ArrowUpRight size={16}/> 0.5%</span>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-white/10 text-slate-300 uppercase text-xs font-bold">
              <tr>
                <th className="p-4">Item Name</th>
                <th className="p-4">Selling Price</th>
                <th className="p-4">Food Cost (COGS)</th>
                <th className="p-4">Profit</th>
                <th className="p-4">Margin %</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {report.map((row) => (
                <tr key={row.id} className="hover:bg-white/5 transition-colors">
                  <td className="p-4 font-medium">{row.item}</td>
                  <td className="p-4 text-slate-300">₹{row.sellPrice}</td>
                  <td className="p-4 text-slate-300">₹{row.foodCost}</td>
                  <td className="p-4 text-emerald-400 font-medium">+₹{row.profit}</td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-2 bg-slate-700 rounded-full overflow-hidden">
                        <div 
                          className={`h-full ${row.margin > 60 ? 'bg-emerald-500' : 'bg-amber-500'}`} 
                          style={{ width: `${row.margin}%` }}
                        ></div>
                      </div>
                      <span className="text-xs text-slate-400">{row.margin}%</span>
                    </div>
                  </td>
                  <td className="p-4">
                    {row.status === 'Critical' ? (
                      <span className="inline-flex items-center gap-1 bg-rose-500/10 text-rose-400 px-2 py-1 rounded text-xs border border-rose-500/20">
                        <AlertTriangle size={12} /> Low Margin
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 bg-emerald-500/10 text-emerald-400 px-2 py-1 rounded text-xs border border-emerald-500/20">
                        Healthy
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
