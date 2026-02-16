'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';

interface NavItem {
  href: string;
  label: string;
  icon: string;
  permission?: string;
  children?: NavItem[];
}

const navItems: NavItem[] = [
  { href: '/', label: 'Dashboard', icon: '🏠', permission: 'admin' },
  // POS & Operations
  { href: '/pos', label: 'POS', icon: '💳', permission: 'pos' },
  { href: '/tables', label: 'Tables', icon: '🪑', permission: 'admin' },
  { href: '/kds', label: 'Kitchen Display', icon: '👨‍🍳', permission: 'admin' },
  { href: '/aggregator', label: 'Aggregator', icon: '📱', permission: 'admin' },
  // Analytics & Reports
  { href: '/analytics', label: 'Analytics', icon: '📊', permission: 'admin' },
  { href: '/analytics/variance', label: 'Variance', icon: '📉', permission: 'admin' },
  // Management
  { href: '/menu', label: 'Menu', icon: '🍽️', permission: 'admin' },
  { href: '/inventory', label: 'Inventory', icon: '📦', permission: 'admin' },
  { href: '/crm', label: 'Customers', icon: '👥', permission: 'admin' },
  { href: '/khata-book', label: 'Khata Book', icon: '📒', permission: 'admin' },
  { href: '/staff', label: 'Staff', icon: '👤', permission: 'admin' },
  { href: '/outlets', label: 'Outlets', icon: '🏪', permission: 'admin' },
  // Operations
  { href: '/orders', label: 'Orders', icon: '📋', permission: 'admin' },
  { href: '/reservations', label: 'Reservations', icon: '📅', permission: 'admin' },
  { href: '/recipes', label: 'Recipes', icon: '📖', permission: 'admin' },
  { href: '/audit-logs', label: 'Audit Logs', icon: '🛡️', permission: 'admin' },
  { href: '/khata-book', label: 'Khata Book', icon: '📒', permission: 'admin' },
  // Admin Section
  {
    href: '/admin',
    label: 'Admin',
    icon: '⚙️',
    permission: 'admin',
    children: [
      { href: '/admin/menu-manager', label: 'Menu Manager', icon: '📝' },
      { href: '/admin/stock-manager', label: 'Stock', icon: '📊' },
      { href: '/admin/stock-history', label: 'Stock History', icon: '📈' },
      { href: '/admin/staff-manager', label: 'Staff', icon: '👥' },
      { href: '/admin/shifts', label: 'Shifts', icon: '🕐' },
      { href: '/admin/wastage', label: 'Wastage', icon: '🗑️' },
      { href: '/admin/purchase-orders', label: 'Purchase Orders', icon: '📋' },
      { href: '/admin/customers', label: 'Customers', icon: '👤' },
      { href: '/admin/stock-reports', label: 'Stock Reports', icon: '📊' },
      { href: '/admin/settings', label: 'Settings', icon: '⚙️' },
    ]
  },
];


export default function Sidebar() {
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('maa_user');
    if (userStr) {
      try {
        const parsedUser = JSON.parse(userStr);
        setUser(parsedUser);
      } catch (e) {
        console.error('Error parsing user', e);
      }
    }
  }, [pathname]); // Re-run check on navigation (e.g. login -> dashboard)

  const role = user?.role || null;

  // Helper function for permission checking
  function checkPermission(userRole: string | null, permission?: string): boolean {
    if (!permission) return true;
    if (!userRole) return false;

    const rolePermissions: Record<string, string[]> = {
      admin: ['pos', 'admin'],
      manager: ['pos', 'admin'],
      waiter: ['pos'],
      staff: ['pos'],
      captain: ['pos', 'tables'],
    };

    // Admin gets everything
    if (userRole === 'admin' || userRole === 'manager') {
      return true;
    }

    return rolePermissions[userRole]?.includes(permission) ?? false;
  }

  // ONLY HIDE FOR LOGIN PAGE AND POS (Allow staff to see restricted sidebar on other pages)
  if (pathname === '/login' || pathname?.startsWith('/pos')) {
    return null;
  }

  return (
    <aside
      className={`${isCollapsed ? 'w-20' : 'w-64'} bg-slate-900 border-r border-slate-800 min-h-screen flex flex-col transition-all duration-300 relative`}
    >
      {/* Collapse Toggle */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -right-3 top-8 bg-slate-800 border border-slate-700 rounded-full p-1 text-slate-400 hover:text-white"
        aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {isCollapsed ? '➡️' : '⬅️'}
      </button>

      {/* Logo */}
      <div className={`flex items-center gap-3 p-4 mb-4 ${isCollapsed ? 'justify-center' : ''}`}>
        <div className="relative w-10 h-10 rounded-full overflow-hidden shadow-lg shadow-indigo-500/20">
          <Image src="/logo.png" alt="Urban Feast logo" width={40} height={40} className="object-cover w-full h-full" />
        </div>
        {!isCollapsed && (
          <div className="overflow-hidden whitespace-nowrap">
            <h1 className="text-white font-bold text-lg">Urban Feast</h1>
            <p className="text-slate-500 text-xs">Enterprise</p>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-2">
        {navItems.map((item) => {
          const hasPermission = checkPermission(role, item.permission);
          if (!hasPermission) return null;

          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 group relative ${isActive
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                } ${isCollapsed ? 'justify-center' : ''}`}
            >
              <span className="text-xl">{item.icon}</span>
              {!isCollapsed && <span className="font-medium">{item.label}</span>}

              {/* Tooltip for Collapsed Mode */}
              {isCollapsed && (
                <div className="absolute left-full ml-4 px-2 py-1 bg-slate-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity z-50 whitespace-nowrap border border-slate-700 pointer-events-none">
                  {item.label}
                </div>
              )}
            </Link>
          );
        })}
      </nav>

      {/* User Logic */}
      <div className="p-4 border-t border-slate-800">
        <div className={`flex items-center gap-3 ${isCollapsed ? 'justify-center' : ''}`}>
          <div className="w-9 h-9 bg-slate-800 rounded-full flex items-center justify-center border border-slate-700">
            <span className="text-indigo-400 font-bold text-sm">
              {user?.name?.substring(0, 1).toUpperCase() || 'U'}
            </span>
          </div>

          {!isCollapsed && (
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-medium text-white truncate">{user?.name || 'Guest'}</p>
              <p className="text-xs text-slate-500 truncate capitalize">{user?.role || 'No Role'}</p>
              <button
                onClick={() => {
                  localStorage.removeItem('maa_token');
                  localStorage.removeItem('maa_user');
                  window.location.href = '/login';
                }}
                className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1 mt-1"
                aria-label="Log out"
              >
                <span>Log Out</span>
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
