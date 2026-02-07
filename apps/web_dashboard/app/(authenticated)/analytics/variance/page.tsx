'use client';

import { useState } from 'react';

// Mock variance data
const mockVarianceData = [
  { id: 'v1', ingredient: 'Tomatoes', expected: 45.0, actual: 42.5, variance: -2.5, unit: 'kg', reason: 'wastage', date: '2026-01-26' },
  { id: 'v2', ingredient: 'Chicken Breast', expected: 15.0, actual: 13.2, variance: -1.8, unit: 'kg', reason: 'portion_error', date: '2026-01-26' },
  { id: 'v3', ingredient: 'Olive Oil', expected: 8.0, actual: 8.5, variance: 0.5, unit: 'L', reason: 'measurement', date: '2026-01-26' },
  { id: 'v4', ingredient: 'Cheese', expected: 12.0, actual: 10.0, variance: -2.0, unit: 'kg', reason: 'unknown', date: '2026-01-25' },
  { id: 'v5', ingredient: 'Pizza Dough', expected: 20.0, actual: 18.5, variance: -1.5, unit: 'kg', reason: 'wastage', date: '2026-01-25' },
];

const reasonLabels: Record<string, { label: string; color: string }> = {
  wastage: { label: 'Wastage', color: 'red' },
  portion_error: { label: 'Portion Error', color: 'orange' },
  measurement: { label: 'Measurement', color: 'blue' },
  theft: { label: 'Possible Theft', color: 'purple' },
  unknown: { label: 'Unknown', color: 'gray' },
};

export default function VariancePage() {
  const [selectedPeriod, setSelectedPeriod] = useState('today');

  const totalVarianceCost = mockVarianceData
    .filter(v => v.variance < 0)
    .reduce((sum, v) => sum + Math.abs(v.variance) * 50, 0); // Assume ₹50/unit avg

  const varianceByReason = mockVarianceData
    .filter(v => v.variance < 0)
    .reduce((acc, v) => {
      acc[v.reason] = (acc[v.reason] || 0) + Math.abs(v.variance);
      return acc;
    }, {} as Record<string, number>);

  return (
    <div className="min-h-screen bg-slate-900 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">Stock Variance Report</h1>
            <p className="text-slate-400">Expected vs Actual consumption analysis</p>
          </div>
          <div className="flex gap-3">
            {['today', 'week', 'month'].map(period => (
              <button
                key={period}
                onClick={() => setSelectedPeriod(period)}
                className={`px-4 py-2 rounded-lg capitalize ${
                  selectedPeriod === period ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {period}
              </button>
            ))}
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-4 gap-6 mb-8">
          <SummaryCard 
            title="Total Variance Cost" 
            value={`₹${totalVarianceCost.toLocaleString()}`} 
            icon="💸"
            color="red"
          />
          <SummaryCard 
            title="Items with Variance" 
            value={mockVarianceData.filter(v => v.variance !== 0).length.toString()} 
            icon="📦"
            color="orange"
          />
          <SummaryCard 
            title="Largest Variance" 
            value="Tomatoes (-2.5kg)" 
            icon="🔴"
            color="red"
          />
          <SummaryCard 
            title="Accuracy Rate" 
            value="94.2%" 
            icon="✅"
            color="green"
          />
        </div>

        {/* Variance by Reason */}
        <div className="grid grid-cols-3 gap-6 mb-8">
          <div className="col-span-2 bg-slate-800 rounded-xl p-6">
            <h3 className="text-white font-semibold mb-4">Variance Details</h3>
            <table className="w-full">
              <thead>
                <tr className="text-slate-400 text-sm">
                  <th className="text-left py-2">Ingredient</th>
                  <th className="text-left py-2">Expected</th>
                  <th className="text-left py-2">Actual</th>
                  <th className="text-left py-2">Variance</th>
                  <th className="text-left py-2">Reason</th>
                </tr>
              </thead>
              <tbody>
                {mockVarianceData.map(item => (
                  <tr key={item.id} className="border-t border-slate-700">
                    <td className="py-3 text-white font-medium">{item.ingredient}</td>
                    <td className="py-3 text-slate-300">{item.expected} {item.unit}</td>
                    <td className="py-3 text-slate-300">{item.actual} {item.unit}</td>
                    <td className={`py-3 font-semibold ${item.variance < 0 ? 'text-red-400' : item.variance > 0 ? 'text-blue-400' : 'text-green-400'}`}>
                      {item.variance > 0 ? '+' : ''}{item.variance} {item.unit}
                    </td>
                    <td className="py-3">
                      <span className={`px-2 py-1 rounded-full text-xs bg-${reasonLabels[item.reason].color}-500/20 text-${reasonLabels[item.reason].color}-400`}>
                        {reasonLabels[item.reason].label}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-slate-800 rounded-xl p-6">
            <h3 className="text-white font-semibold mb-4">By Reason</h3>
            {Object.entries(varianceByReason).map(([reason, amount]) => (
              <div key={reason} className="flex justify-between items-center py-3 border-b border-slate-700 last:border-0">
                <span className="text-slate-300">{reasonLabels[reason]?.label || reason}</span>
                <span className="text-red-400 font-semibold">-{amount.toFixed(1)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recommendations */}
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-6">
          <h3 className="text-amber-400 font-semibold mb-3">💡 Recommendations</h3>
          <ul className="space-y-2 text-slate-300">
            <li>• <strong>Tomatoes:</strong> Review storage conditions - high wastage detected</li>
            <li>• <strong>Chicken:</strong> Retrain staff on portion control</li>
            <li>• <strong>Cheese:</strong> Investigate unexplained variance (-2kg)</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ title, value, icon, color }: { 
  title: string; 
  value: string; 
  icon: string;
  color: 'red' | 'orange' | 'green' | 'blue';
}) {
  return (
    <div className="bg-slate-800 rounded-xl p-6">
      <div className="flex justify-between items-start mb-4">
        <span className="text-2xl">{icon}</span>
      </div>
      <p className="text-slate-400 text-sm mb-1">{title}</p>
      <p className={`text-2xl font-bold text-${color}-400`}>{value}</p>
    </div>
  );
}
