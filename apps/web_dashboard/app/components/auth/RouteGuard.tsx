'use client';

import { useEffect, useState,ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';

interface RouteGuardProps {
  children: ReactNode;
  requiredPermission?: string;
  requireAuth?: boolean;
  fallbackPath?: string;
}

// Permission mapping by role
const ROLE_PERMISSIONS: Record<string, string[]> = {
  admin: ['pos', 'tables', 'kds', 'aggregator', 'admin', 'analytics', 'inventory', 'crm', 'menu', 'outlets', 'reservations', 'staff'],
  manager: ['pos', 'tables', 'kds', 'aggregator', 'admin', 'analytics', 'inventory', 'crm'],
  captain: ['pos', 'tables', 'kds'],
  waiter: ['pos', 'tables'],
};

// Routes that don't require authentication
const PUBLIC_ROUTES = ['/login', '/forgot-password', '/register'];

export default function RouteGuard({ 
  children, 
  requiredPermission,
  requireAuth = true,
  fallbackPath = '/login'
}: RouteGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    checkAuth();
  }, [pathname]);

  function checkAuth() {
    // Skip check for public routes
    if (PUBLIC_ROUTES.includes(pathname)) {
      setIsAuthorized(true);
      setIsChecking(false);
      return;
    }

    // Check if user is logged in
    const token = localStorage.getItem('maa_token');
    const userStr = localStorage.getItem('maa_user');

    if (!token || !userStr) {
      if (requireAuth) {
        router.replace(fallbackPath);
        return;
      }
      setIsAuthorized(true);
      setIsChecking(false);
      return;
    }

    // Parse user and check permissions
    try {
      const user = JSON.parse(userStr);
      const userRole = user.role || 'waiter';
      const permissions = ROLE_PERMISSIONS[userRole] || [];

      // Check specific permission if required
      if (requiredPermission) {
        if (!permissions.includes(requiredPermission)) {
          router.replace('/unauthorized');
          return;
        }
      }

      // Check route-based permissions
      const routePermission = getRoutePermission(pathname);
      if (routePermission && !permissions.includes(routePermission)) {
        router.replace('/unauthorized');
        return;
      }

      setIsAuthorized(true);
    } catch {
      router.replace(fallbackPath);
      return;
    }

    setIsChecking(false);
  }

  function getRoutePermission(path: string): string | null {
    if (path.startsWith('/pos')) return 'pos';
    if (path.startsWith('/tables')) return 'tables';
    if (path.startsWith('/kds')) return 'kds';
    if (path.startsWith('/aggregator')) return 'aggregator';
    if (path.startsWith('/admin')) return 'admin';
    if (path.startsWith('/analytics')) return 'analytics';
    if (path.startsWith('/inventory')) return 'inventory';
    if (path.startsWith('/crm')) return 'crm';
    if (path.startsWith('/menu')) return 'menu';
    if (path.startsWith('/outlets')) return 'outlets';
    if (path.startsWith('/reservations')) return 'admin';
    if (path.startsWith('/staff')) return 'admin';
    return null;
  }

  if (isChecking) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-950">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  if (!isAuthorized) {
    return null;
  }

  return <>{children}</>;
}

// Hook to check permissions in components
export function usePermission(permission: string): boolean {
  const [hasPermission, setHasPermission] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem('maa_user');
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        const permissions = ROLE_PERMISSIONS[user.role] || [];
        setHasPermission(permissions.includes(permission));
      } catch {
        setHasPermission(false);
      }
    }
  }, [permission]);

  return hasPermission;
}

// Component to conditionally render based on permission
export function PermissionGate({ 
  permission, 
  children, 
  fallback = null 
}: { 
  permission: string; 
  children: ReactNode; 
  fallback?: ReactNode;
}) {
  const hasPermission = usePermission(permission);
  return hasPermission ? <>{children}</> : <>{fallback}</>;
}
