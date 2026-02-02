"use client";

import React, { useState } from 'react';
import { Users, TrendingUp, Clock, Crown, ChevronRight } from 'lucide-react';

// --- Mock Data ---
const segments = [
  { id: 1, name: "High Spenders", count: 120, definition: "Spend > ₹5000/mo", icon: Crown, color: "text-amber-400", bg: "bg-amber-400/10", border: "border-amber-400/20" },
  { id: 2, name: "Regulars", count: 450, definition: "Visits > 3x/mo", icon: Users, color: "text-blue-400", bg: "bg-blue-400/10", border: "border-blue-400/20" },
  { id: 3, name: "Dormant", count: 85, definition: "No visit > 30 days", icon: Clock, color: "text-rose-400", bg: "bg-rose-400/10", border: "border-rose-400/20" },
  { id: 4, name: "New Customers", count: 32, definition: "First visit this week", icon: TrendingUp, color: "text-emerald-400", bg: "bg-emerald-400/10", border: "border-emerald-400/20" },
];

const mockCustomers = [
  { name: "Rahul Sharma", phone: "+91 98765 43210", spend: "₹12,400", visits: 8 },
  { name: "Priya Singh", phone: "+91 91234 56789", spend: "₹8,500", visits: 5 },
  { name: "Amit Patel", phone: "+91 99887 76655", spend: "₹6,200", visits: 4 },
];

export default function CustomerSegments() {
  const [activeSegment, setActiveSegment] = useState(1);

  return (
    <div className="min-h-screen bg-slate-900 text-white p-8 font-sans">
      <div className="max-w-7xl mx-auto">
        
        <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-indigo-400 mb-2">
          Customer Segments
        </h1>
        <p className="text-slate-400 mb-8">Analyze your customer base and target specific groups.</p>

        {/* Segments Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          {segments.map((seg) => {
            const Icon = seg.icon;
            const isActive = activeSegment === seg.id;
            
            return (
              <div 
                key={seg.id}
                onClick={() => setActiveSegment(seg.id)}
                className={`p-6 rounded-2xl cursor-pointer transition-all duration-300 border ${isActive ? 'bg-white/10 border-indigo-500 ring-1 ring-indigo-500/50' : 'bg-white/5 border-white/10 hover:bg-white/10'}`}
              >
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${seg.bg} ${seg.color} border ${seg.border}`}>
                  <Icon size={24} />
                </div>
                <h3 className="text-2xl font-bold text-white mb-1">{seg.count}</h3>
                <p className="font-semibold text-slate-200">{seg.name}</p>
                <p className="text-xs text-slate-500 mt-2">{seg.definition}</p>
              </div>
            );
          })}
        </div>

        {/* Details Section */}
        <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-slate-200">
              Customers in <span className="text-indigo-400">{segments.find(s => s.id === activeSegment)?.name}</span>
            </h2>
            <button className="text-sm text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1">
              View All <ChevronRight size={16} />
            </button>
          </div>

          <table className="w-full text-left">
            <thead className="bg-white/5 text-slate-400 uppercase text-xs font-bold">
              <tr>
                <th className="p-4 rounded-l-lg">Name</th>
                <th className="p-4">Phone</th>
                <th className="p-4">Total Spend</th>
                <th className="p-4 rounded-r-lg">Visits (30d)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {mockCustomers.map((cust, i) => (
                <tr key={i} className="hover:bg-white/5 transition-colors">
                  <td className="p-4 font-medium">{cust.name}</td>
                  <td className="p-4 text-slate-400">{cust.phone}</td>
                  <td className="p-4 text-emerald-400 font-medium">{cust.spend}</td>
                  <td className="p-4 text-slate-300">{cust.visits}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      </div>
    </div>
  );
}
