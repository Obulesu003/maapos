"use client";

import React from 'react';
import { Clock, Users, ArrowUp } from 'lucide-react';

export default function TatAnalytics() {
  return (
    <div className="min-h-screen bg-slate-900 text-white p-8 font-sans">
      <div className="max-w-6xl mx-auto">
        
        <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-400 mb-2">
          Table Turnaround (TAT)
        </h1>
        <p className="text-slate-400 mb-8">Optimize seating efficiency and reduce wait times.</p>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="p-6 rounded-2xl bg-slate-800 border border-slate-700">
            <p className="text-slate-400 text-sm">Avg Dining Time</p>
            <h3 className="text-3xl font-bold text-white mt-2">45m</h3>
          </div>
          <div className="p-6 rounded-2xl bg-slate-800 border border-slate-700">
            <p className="text-slate-400 text-sm">Table Utilization</p>
            <h3 className="text-3xl font-bold text-white mt-2">82%</h3>
          </div>
          <div className="p-6 rounded-2xl bg-slate-800 border border-slate-700">
            <p className="text-slate-400 text-sm">Lost Revenue (Wait)</p>
            <h3 className="text-3xl font-bold text-rose-400 mt-2">₹12k</h3>
          </div>
        </div>

        {/* Mock Chart Area */}
        <div className="p-8 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl mb-8 min-h-[300px] flex items-end justify-between gap-4">
           {/* Mock Bar Chart */}
           {[30, 45, 60, 80, 50, 40, 30, 20, 10, 50, 90, 100].map((h, i) => (
             <div key={i} className="w-full bg-blue-500/20 rounded-t-lg relative group transition-all hover:bg-cyan-500/50" style={{ height: `${h}%` }}>
                <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                  {h}%
                </div>
             </div>
           ))}
        </div>
        <p className="text-center text-slate-500 text-sm -mt-4 mb-8">Occupancy per Hour (11 AM - 11 PM)</p>

        {/* Slow Tables */}
        <div className="p-6 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl">
           <h3 className="font-bold text-lg mb-4">⚠️ Slow Tables (Currently Occupied &gt; 60m)</h3>
           <div className="space-y-2">
              <div className="flex justify-between items-center p-3 bg-slate-800/50 rounded-lg border border-slate-700">
                 <span className="font-bold">Table #8</span>
                 <span className="text-slate-400">Occupied: <span className="text-orange-400 font-bold">75 mins</span></span>
                 <span className="text-xs text-slate-500">Waiter: Amit</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-slate-800/50 rounded-lg border border-slate-700">
                 <span className="font-bold">Table #2</span>
                 <span className="text-slate-400">Occupied: <span className="text-red-400 font-bold">95 mins</span></span>
                 <span className="text-xs text-slate-500">Waiter: Priya</span>
              </div>
           </div>
        </div>

      </div>
    </div>
  );
}
