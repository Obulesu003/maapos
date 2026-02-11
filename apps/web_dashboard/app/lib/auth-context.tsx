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

  useEffect(() => {
    const storedToken = localStorage.getItem('maa_token');
    const storedUser = localStorage.getItem('maa_user');
    
    if (storedToken && storedUser) {
      setToken(storedToken);
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem('maa_user');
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
    localStorage.removeItem('maa_token');
    localStorage.removeItem('maa_user');
    localStorage.removeItem('token'); // KDS Socket.IO token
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
      isManager 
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
