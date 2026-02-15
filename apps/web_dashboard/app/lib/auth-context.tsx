'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User } from './api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  hasPermission: (permission: string) => boolean;
  isAdmin: boolean;
  isManager: boolean;
  currentOutlet: { id: string; name: string } | null;
  setCurrentOutlet: (outlet: { id: string; name: string }) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const ROLE_PERMISSIONS: Record<string, string[]> = {
  admin: [
    'pos', 'tables', 'kds', 'aggregator',
    'admin', 'menu-manager', 'stock-manager', 'staff-manager',
    'shifts', 'wastage', 'purchase-orders', 'customers', 'settings',
    'analytics', 'crm', 'inventory', 'reports', 'rbac'
  ],
  manager: [
    'pos', 'tables', 'kds', 'aggregator',
    'admin', 'menu-manager', 'stock-manager', 'staff-manager',
    'shifts', 'wastage', 'customers',
    'analytics', 'reports'
  ],
  captain: [
    'pos', 'tables', 'kds', 'customers', 'shifts'
  ],
  waiter: [
    'pos', 'tables', 'customers'
  ],
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [currentOutlet, setCurrentOutletState] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    const storedToken = localStorage.getItem('maa_token');
    const storedUser = localStorage.getItem('maa_user');
    const storedOutlet = localStorage.getItem('maa_current_outlet');

    if (storedToken && storedUser) {
      setToken(storedToken);
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem('maa_user');
      }
    }

    if (storedOutlet) {
      try {
        setCurrentOutletState(JSON.parse(storedOutlet));
      } catch {
        localStorage.removeItem('maa_current_outlet');
      }
    }

    setIsLoading(false);
  }, []);

  const login = (newToken: string, newUser: User) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem('maa_token', newToken);
    localStorage.setItem('maa_user', JSON.stringify(newUser));
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setCurrentOutletState(null);
    localStorage.removeItem('maa_token');
    localStorage.removeItem('maa_user');
    localStorage.removeItem('maa_current_outlet');
  };

  const setCurrentOutlet = (outlet: { id: string; name: string }) => {
    setCurrentOutletState(outlet);
    localStorage.setItem('maa_current_outlet', JSON.stringify(outlet));
  };

  const hasPermission = (permission: string): boolean => {
    if (!user) return false;
    const permissions = ROLE_PERMISSIONS[user.role] || [];
    return permissions.includes(permission);
  };

  const isAdmin = user?.role === 'admin';
  const isManager = user?.role === 'manager' || user?.role === 'admin';

  return (
    <AuthContext.Provider value={{
      user,
      token,
      isLoading,
      login,
      logout,
      hasPermission,
      isAdmin,
      isManager,
      currentOutlet,
      setCurrentOutlet
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// Role Guard Component
interface RoleGuardProps {
  children: ReactNode;
  permission: string;
  fallback?: ReactNode;
}

export function RoleGuard({ children, permission, fallback = null }: RoleGuardProps) {
  const { hasPermission, isLoading } = useAuth();

  if (isLoading) {
    return <div className="animate-pulse bg-slate-800 rounded-lg h-32" />;
  }

  if (!hasPermission(permission)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}

// Helper function to get outlet ID from auth context
export function getOutletIdFromAuth(): string | null {
  if (typeof window === 'undefined') return null;

  const stored = localStorage.getItem('maa_current_outlet');
  if (stored) {
    try {
      const outlet = JSON.parse(stored);
      return outlet.id;
    } catch {
      return null;
    }
  }
  return null;
}
