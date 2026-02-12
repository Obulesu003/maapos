'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { getAnalytics } from '../../lib/api';

interface DashboardStats {
  todayRevenue: number;
  todayOrders: number;
  activeStaff: number;
  openTables: number;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    todayRevenue: 0,
    todayOrders: 0,
    activeStaff: 0,
    openTables: 0
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  async function loadStats() {
    try {
      const data = await getAnalytics('today');
      setStats({
        todayRevenue: data.todaySales || 0,
        todayOrders: data.ordersToday || 0,
        activeStaff: 5, // Mock for now
        openTables: 12, // Mock for now
      });
    } catch (error) {
      console.error('Failed to load stats:', error);
    } finally {
      setIsLoading(false);
    }
  }

  const adminModules = [
    {
      href: '/admin/menu-manager',
      label: 'Menu Manager',
      icon: '📝',
      desc: 'Add, edit, and manage menu items',
      color: 'from-emerald-500 to-teal-600'
    },
    {
      href: '/admin/stock-manager',
      label: 'Stock Manager',
      icon: '📊',
      desc: 'Track inventory and stock levels',
      color: 'from-blue-500 to-cyan-600'
    },
    {
      href: '/admin/staff-manager',
      label: 'Staff Manager',
      icon: '👥',
      desc: 'Manage staff accounts and roles',
      color: 'from-indigo-500 to-violet-600'
    },
    {
      href: '/admin/shifts',
      label: 'Shift Management',
      icon: '🕐',
      desc: 'Open/close shifts and view history',
      color: 'from-orange-500 to-amber-600'
    },
    {
      href: '/admin/wastage',
      label: 'Wastage Log',
      icon: '🗑️',
      desc: 'Record and track wastage',
      color: 'from-red-500 to-rose-600'
    },
    {
      href: '/admin/purchase-orders',
      label: 'Purchase Orders',
      icon: '📋',
      desc: 'Create and manage purchase orders',
      color: 'from-pink-500 to-fuchsia-600'
    },
    {
      href: '/admin/customers',
      label: 'Customers',
      icon: '👤',
      desc: 'View customer list and loyalty',
      color: 'from-cyan-500 to-sky-600'
    },
    {
      href: '/admin/stock-reports',
      label: 'Stock Reports',
      icon: '📊',
      desc: 'View detailed sales and restock logs',
      color: 'from-blue-500 to-indigo-600'
    },
    {
      href: '/admin/settings',
      label: 'Settings',
      icon: '⚙️',
      desc: 'Outlet and system settings',
      color: 'from-slate-500 to-slate-600'
    },
    {
      href: '/admin/stations',
      label: 'KDS Management',
      icon: '🍳',
      desc: 'Manage kitchen stations and routing',
      color: 'from-orange-500 to-amber-600'
    },
  ];

  const quickStats = [
    { label: "Today's Revenue", value: `₹${stats.todayRevenue.toLocaleString()}`, icon: '💰', color: 'text-emerald-400' },
    { label: "Today's Orders", value: stats.todayOrders.toString(), icon: '📦', color: 'text-blue-400' },
    { label: 'Active Staff', value: stats.activeStaff.toString(), icon: '👤', color: 'text-indigo-400' },
    { label: 'Open Tables', value: stats.openTables.toString(), icon: '🪑', color: 'text-amber-400' },
  ];

  return (
    <div className="p-6 min-h-screen bg-slate-950">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">Admin Dashboard</h1>
        <p className="text-slate-400 mt-1">Manage your restaurant operations</p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {quickStats.map((stat) => (
          <div
            key={stat.label}
            className="bg-slate-900 border border-slate-800 rounded-xl p-4"
          >
            <div className="flex items-center gap-3">
              <span className="text-2xl">{stat.icon}</span>
              <div>
                <p className="text-slate-500 text-sm">{stat.label}</p>
                <p className={`text-2xl font-bold ${stat.color}`}>
                  {isLoading ? '-' : stat.value}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Admin Modules Grid */}
      <h2 className="text-xl font-bold text-white mb-4">Management Modules</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {adminModules.map((module) => (
          <Link
            key={module.href}
            href={module.href}
            className="group bg-slate-900 border border-slate-800 rounded-xl p-6 hover:border-slate-700 transition-all hover:scale-102"
          >
            <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${module.color} flex items-center justify-center text-2xl mb-4`}>
              {module.icon}
            </div>
            <h3 className="text-lg font-bold text-white group-hover:text-indigo-400 transition-colors">
              {module.label}
            </h3>
            <p className="text-sm text-slate-500 mt-1">{module.desc}</p>
          </Link>
        ))}
      </div>

      {/* Quick Actions */}
      <h2 className="text-xl font-bold text-white mt-8 mb-4">Quick Actions</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Link
          href="/pos"
          className="flex items-center gap-3 bg-indigo-600 rounded-xl p-4 text-white hover:bg-indigo-500 transition-colors"
        >
          <span className="text-2xl">💳</span>
          <span className="font-medium">Open POS</span>
        </Link>
        <Link
          href="/tables"
          className="flex items-center gap-3 bg-emerald-600 rounded-xl p-4 text-white hover:bg-emerald-500 transition-colors"
        >
          <span className="text-2xl">🪑</span>
          <span className="font-medium">View Tables</span>
        </Link>
        <Link
          href="/kds"
          className="flex items-center gap-3 bg-orange-600 rounded-xl p-4 text-white hover:bg-orange-500 transition-colors"
        >
          <span className="text-2xl">👨‍🍳</span>
          <span className="font-medium">Kitchen Display</span>
        </Link>
        <Link
          href="/analytics"
          className="flex items-center gap-3 bg-cyan-600 rounded-xl p-4 text-white hover:bg-cyan-500 transition-colors"
        >
          <span className="text-2xl">📊</span>
          <span className="font-medium">View Analytics</span>
        </Link>
      </div>
    </div>
  );
}
