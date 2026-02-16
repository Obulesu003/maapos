'use client';

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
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

/** Token expiry duration: 8 hours in milliseconds */
const TOKEN_EXPIRY_MS = 8 * 60 * 60 * 1000;
/** Check token expiry every 5 minutes */
const EXPIRY_CHECK_INTERVAL_MS = 5 * 60 * 1000;

const TOKEN_KEY = 'maa_token';
const USER_KEY = 'maa_user';
const TOKEN_EXPIRES_KEY = 'maa_token_expires';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(TOKEN_EXPIRES_KEY);
  }, []);

  /** Check if the stored token has expired. */
  const checkTokenExpiry = useCallback(() => {
    const expiresStr = localStorage.getItem(TOKEN_EXPIRES_KEY);
    if (!expiresStr) return;

    const expiresAt = parseInt(expiresStr, 10);
    if (isNaN(expiresAt)) return;

    if (Date.now() >= expiresAt) {
      console.warn('[Auth] Token expired, logging out');
      logout();
    }
  }, [logout]);

  useEffect(() => {
    const storedToken = localStorage.getItem(TOKEN_KEY);
    const storedUser = localStorage.getItem(USER_KEY);
    const storedExpiry = localStorage.getItem(TOKEN_EXPIRES_KEY);

    // Check expiry before restoring session
    if (storedExpiry) {
      const expiresAt = parseInt(storedExpiry, 10);
      if (!isNaN(expiresAt) && Date.now() >= expiresAt) {
        // Token expired — clear everything
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        localStorage.removeItem(TOKEN_EXPIRES_KEY);
        setIsLoading(false);
        return;
      }
    }

    if (storedToken && storedUser) {
      setToken(storedToken);
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem(USER_KEY);
      }
    }
    setIsLoading(false);
  }, []);

  // Periodic expiry check every 5 minutes
  useEffect(() => {
    if (!token) return;

    const interval = setInterval(checkTokenExpiry, EXPIRY_CHECK_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [token, checkTokenExpiry]);

  const login = (newToken: string, newUser: User) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem(TOKEN_KEY, newToken);
    localStorage.setItem(USER_KEY, JSON.stringify(newUser));
    localStorage.setItem(TOKEN_EXPIRES_KEY, String(Date.now() + TOKEN_EXPIRY_MS));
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
