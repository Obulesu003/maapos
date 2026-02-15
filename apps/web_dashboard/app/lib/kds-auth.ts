'use client';

import { verifyKdsPin, logoutKdsSession } from './api';

export interface StationAuth {
  stationId: string;
  stationName: string;
  role: 'admin' | 'station' | 'expo';
  pin: string;
}

// Fallback station credentials (used if database is unavailable)
export const STATION_CREDENTIALS: StationAuth[] = [
  // Admin - can see everything
  { stationId: 'admin', stationName: 'Administrator', role: 'admin', pin: '0000' },

  // Expo/Central Station - can see all stations
  { stationId: 'expo', stationName: 'Expo (Central)', role: 'expo', pin: '1111' },

  // Individual Stations
  { stationId: 'grill', stationName: 'Grill Station', role: 'station', pin: '2222' },
  { stationId: 'fryer', stationName: 'Fryer Station', role: 'station', pin: '3333' },
  { stationId: 'salad', stationName: 'Salad Station', role: 'station', pin: '4444' },
  { stationId: 'dessert', stationName: 'Dessert Station', role: 'station', pin: '5555' },
  { stationId: 'drinks', stationName: 'Drinks Station', role: 'station', pin: '6666' },
  { stationId: 'pizza', stationName: 'Pizza Station', role: 'station', pin: '7777' },
];

export interface KdsSession {
  stationId: string;
  stationName: string;
  role: 'admin' | 'station' | 'expo';
  authenticatedAt: string;
  sessionId?: string; // Database session ID
}

const KDS_SESSION_KEY = 'kds_session';
const USE_DATABASE_AUTH = true; // Toggle to use database authentication

export async function authenticateStation(pin: string): Promise<KdsSession | null> {
  // Try database authentication first
  if (USE_DATABASE_AUTH) {
    try {
      const result = await verifyKdsPin(pin);

      if (result.success && result.stationId && result.stationName && result.role) {
        const session: KdsSession = {
          stationId: result.stationId,
          stationName: result.stationName,
          role: result.role,
          authenticatedAt: new Date().toISOString(),
          sessionId: result.sessionId,
        };

        // Store session in localStorage
        if (typeof window !== 'undefined') {
          localStorage.setItem(KDS_SESSION_KEY, JSON.stringify(session));
        }

        return session;
      }
    } catch (error) {
      console.error('[authenticateStation] Database auth failed, falling back to local:', error);
    }
  }

  // Fallback to local credentials
  const credential = STATION_CREDENTIALS.find((c) => c.pin === pin);

  if (!credential) {
    return null;
  }

  const session: KdsSession = {
    stationId: credential.stationId,
    stationName: credential.stationName,
    role: credential.role,
    authenticatedAt: new Date().toISOString(),
  };

  // Store session in localStorage
  if (typeof window !== 'undefined') {
    localStorage.setItem(KDS_SESSION_KEY, JSON.stringify(session));
  }

  return session;
}

export function getKdsSession(): KdsSession | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const sessionStr = localStorage.getItem(KDS_SESSION_KEY);
  if (!sessionStr) {
    return null;
  }

  try {
    return JSON.parse(sessionStr);
  } catch {
    return null;
  }
}

export async function clearKdsSession(): Promise<void> {
  const session = getKdsSession();

  // Logout from database if we have a session ID
  if (session?.sessionId) {
    try {
      await logoutKdsSession(session.sessionId);
    } catch (error) {
      console.error('[clearKdsSession] Failed to logout from database:', error);
    }
  }

  // Clear local storage
  if (typeof window !== 'undefined') {
    localStorage.removeItem(KDS_SESSION_KEY);
  }
}

export function canAccessStation(session: KdsSession | null, targetStation: string): boolean {
  if (!session) return false;

  // Admin can access everything
  if (session.role === 'admin') return true;

  // Expo can see all stations
  if (session.role === 'expo') return true;

  // Station operators can only see their own station
  if (session.role === 'station') {
    return session.stationId === targetStation || targetStation === 'all';
  }

  return false;
}

export function getAccessibleStations(session: KdsSession | null): string[] {
  if (!session) return [];

  // Admin and Expo can see all
  if (session.role === 'admin' || session.role === 'expo') {
    return ['all', 'grill', 'fryer', 'salad', 'dessert', 'drinks', 'pizza'];
  }

  // Station operators can only see their station
  if (session.role === 'station') {
    return [session.stationId];
  }

  return [];
}

export function getDefaultStation(session: KdsSession | null): string {
  if (!session) return 'all';

  // Admin and Expo default to 'all'
  if (session.role === 'admin' || session.role === 'expo') {
    return 'all';
  }

  // Station operators default to their station
  return session.stationId;
}
