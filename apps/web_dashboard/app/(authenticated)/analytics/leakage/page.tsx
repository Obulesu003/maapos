"use client";

import React from 'react';
import { AlertCircle, Ban, Gift, ArrowDown } from 'lucide-react';

export default function LeakageReports() {
  const leaks = [
    { type: "Void Items", count: 12, value: 4500, color: "text-orange-400", bg: "bg-orange-500/10", icon: AlertCircle },
    { type: "Cancelled Bills", count: 3, value: 2100, color: "text-rose-400", bg: "bg-rose-500/10", icon: Ban },
    { type: "Complimentary", count: 5, value: 1800, color: "text-blue-400", bg: "bg-blue-500/10", icon: Gift },
  ];

  const reasons = [
    { reason: "Customer Disliked Food", count: 8, percentage: 40 },
    { reason: "Mistake Entry", count: 5, percentage: 25 },
    { reason: "Long Wait Time", count: 4, percentage: 20 },
    { reason: "Spoiled Item", count: 3, percentage: 15 },
  ];

  return (
    <div className="min-h-screen bg-slate-900 text-white p-8 font-sans">
      <div className="max-w-6xl mx-auto">
        
        <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-red-400 to-rose-400 mb-2">
          Revenue Leakage
        </h1>
        <p className="text-slate-400 mb-8">Monitor voids, cancellations, and discounts to plug potential losses.</p>

        {/* KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {leaks.map((leak) => {
            const Icon = leak.icon;
            return (
              <div key={leak.type} className="p-6 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl">
                <div className="flex justify-between items-start mb-4">
                  <div className={`p-3 rounded-lg ${leak.bg} ${leak.color}`}>
                    <Icon size={24} />
                  </div>
                  <span className="text-xs font-bold bg-white/10 px-2 py-1 rounded text-slate-300">Today</span>
                </div>
                <h3 className="text-3xl font-bold text-white mb-1">₹{leak.value}</h3>
                <p className="text-slate-400 text-sm">{leak.count} incidents</p>
              </div>
            );
          })}
        </div>

        {/* Reasons Analysis */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="p-6 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl">
            <h3 className="text-xl font-bold mb-6">Top Reasons</h3>
            <div className="space-y-4">
              {reasons.map((r) => (
                <div key={r.reason}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-200">{r.reason}</span>
                    <span className="text-slate-400">{r.count} times</span>
                  </div>
                  <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-rose-500" 
                      style={{ width: `${r.percentage}%` }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-6 rounded-2xl border border-rose-500/20 bg-rose-500/5 backdrop-blur-xl">
            <h3 className="text-xl font-bold mb-4 text-rose-400">Suspicious Activity</h3>
            <div className="space-y-4">
              <div className="p-4 bg-slate-900/50 rounded-xl border border-white/5">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-bold text-slate-200">Waiter: Rahul</span>
                  <span className="text-xs text-rose-300 bg-rose-900/50 px-2 py-0.5 rounded">High Risk</span>
                </div>
                <p className="text-sm text-slate-400">Voided 5 items today. 3x higher than average.</p>
              </div>
              <div className="p-4 bg-slate-900/50 rounded-xl border border-white/5">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-bold text-slate-200">Table #4</span>
                  <span className="text-xs text-orange-300 bg-orange-900/50 px-2 py-0.5 rounded">Check Camera</span>
                </div>
                <p className="text-sm text-slate-400">Bill cancelled after printing (₹1,200).</p>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
