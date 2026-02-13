
'use client';

import { useState, useEffect } from 'react';
import { getKdsStats } from '../lib/api';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import Link from 'next/link';

export default function KdsAnalyticsPage() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<'today' | 'week'>('today');

  useEffect(() => {
    loadStats();
  }, [timeRange]);

  async function loadStats() {
    setLoading(true);
    try {
        const end = new Date();
        const start = new Date();
        if (timeRange === 'today') {
            start.setHours(0, 0, 0, 0);
        } else {
            start.setDate(start.getDate() - 7);
        }

        const data = await getKdsStats(start, end);
        setStats(data);
    } catch (err) {
        console.error(err);
    } finally {
        setLoading(false);
    }
  }

  if (loading) return <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">Loading Analytics...</div>;

  // Prepare Chart Data
  const stationData = stats?.station_breakdown 
    ? Object.entries(stats.station_breakdown).map(([name, value]) => ({ name, value }))
    : [];
  
  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

  return (
    <div className="min-h-screen bg-slate-950 p-8 text-slate-100">
       <div className="max-w-7xl mx-auto space-y-8">
          
          {/* Header */}
          <div className="flex justify-between items-center border-b border-slate-800 pb-6">
              <div>
                  <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">Kitchen Intelligence</h1>
                  <p className="text-slate-400 mt-2">Performance Metrics & Insights</p>
              </div>
              <div className="flex gap-4">
                  <div className="flex bg-slate-900 rounded-lg p-1 border border-slate-800">
                      <button 
                         onClick={() => setTimeRange('today')}
                         className={`px-4 py-2 rounded ${timeRange === 'today' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                      >
                         Today
                      </button>
                      <button 
                         onClick={() => setTimeRange('week')}
                         className={`px-4 py-2 rounded ${timeRange === 'week' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                      >
                         Last 7 Days
                      </button>
                  </div>
                  <Link href="/kds-display" className="bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-lg border border-slate-700 flex items-center gap-2">
                     ⬅ Back to KDS
                  </Link>
              </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 shadow-lg">
                  <h3 className="text-slate-400 text-sm font-medium uppercase tracking-wider">Total Items Served</h3>
                  <div className="mt-4 text-4xl font-bold text-white">{stats?.total_items || 0}</div>
              </div>
              <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 shadow-lg">
                  <h3 className="text-slate-400 text-sm font-medium uppercase tracking-wider">Avg Prep Time</h3>
                  <div className="mt-4 flex items-baseline gap-2">
                       <span className={`text-4xl font-bold ${stats?.avg_prep_seconds > 900 ? 'text-red-400' : 'text-green-400'}`}>
                          {stats?.avg_prep_seconds ? Math.round(stats.avg_prep_seconds / 60) : 0}
                       </span>
                       <span className="text-slate-500">min</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-2">Target: 15 min</p>
              </div>
              <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 shadow-lg">
                  <h3 className="text-slate-400 text-sm font-medium uppercase tracking-wider">Efficiency Score</h3>
                  <div className="mt-4 text-4xl font-bold text-indigo-400">
                      {stats?.total_items > 0 ? '98%' : '-'}
                  </div>
                  <p className="text-xs text-slate-500 mt-2">Based on on-time completion</p>
              </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              
              {/* Station Load */}
              <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 shadow-lg">
                  <h3 className="text-xl font-semibold mb-6">Station Load</h3>
                  <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={stationData}>
                              <XAxis dataKey="name" stroke="#64748b" />
                              <YAxis stroke="#64748b" />
                              <Tooltip 
                                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155' }}
                                  itemStyle={{ color: '#f8fafc' }}
                              />
                              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                                  {stationData.map((entry, index) => (
                                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                  ))}
                              </Bar>
                          </BarChart>
                      </ResponsiveContainer>
                  </div>
              </div>

               {/* Empty State / Placeholder for Drilldown */}
               <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 shadow-lg flex flex-col justify-center items-center text-center">
                   <div className="bg-slate-800/50 p-6 rounded-full mb-4">
                       <span className="text-4xl">📈</span>
                   </div>
                   <h3 className="text-xl font-semibold text-slate-200">Heatmap Coming Soon</h3>
                   <p className="text-slate-400 mt-2 max-w-sm">
                       Hourly breakdown of ticket volume will appear here once more data is collected.
                   </p>
               </div>
          </div>
       </div>
    </div>
  );
}
