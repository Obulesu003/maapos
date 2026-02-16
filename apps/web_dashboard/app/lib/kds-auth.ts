'use client';

import { verifyKdsPin, logoutKdsSession } from './api';

export interface KdsSession {
  stationId: string;
  stationName: string;
  role: 'admin' | 'station' | 'expo';
  authenticatedAt: string;
  sessionId?: string;
}

const KDS_SESSION_KEY = 'kds_session';

export async function authenticateStation(pin: string): Promise<KdsSession | null> {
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

      if (typeof window !== 'undefined') {
        localStorage.setItem(KDS_SESSION_KEY, JSON.stringify(session));
      }

      return session;
    }

    return null;
  } catch (error) {
    console.error('[authenticateStation] Authentication failed:', error);
    return null;
  }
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
    const session: KdsSession = JSON.parse(sessionStr);

    // Check session age - expire after 12 hours
    if (session.authenticatedAt) {
      const ageMs = Date.now() - new Date(session.authenticatedAt).getTime();
      const maxAgeMs = 12 * 60 * 60 * 1000; // 12 hours
      if (ageMs > maxAgeMs) {
        localStorage.removeItem(KDS_SESSION_KEY);
        return null;
      }
    }

    return session;
  } catch {
    return null;
  }
}

export async function clearKdsSession(): Promise<void> {
  const session = getKdsSession();

  if (session?.sessionId) {
    try {
      await logoutKdsSession(session.sessionId);
    } catch (error) {
      console.error('[clearKdsSession] Failed to logout from database:', error);
    }
  }

  if (typeof window !== 'undefined') {
    localStorage.removeItem(KDS_SESSION_KEY);
  }
}

export function canAccessStation(session: KdsSession | null, targetStation: string): boolean {
  if (!session) return false;

  if (session.role === 'admin') return true;
  if (session.role === 'expo') return true;

  if (session.role === 'station') {
    return session.stationId === targetStation || targetStation === 'all';
  }

  return false;
}

export function getAccessibleStations(session: KdsSession | null): string[] {
  if (!session) return [];

  if (session.role === 'admin' || session.role === 'expo') {
    // Return 'all' — the page will show all loaded stations from DB
    return ['all'];
  }

  if (session.role === 'station') {
    // Return both ID and name so filtering works regardless of which is used
    return [session.stationId, session.stationName.toLowerCase()];
  }

  return [];
}

export function getDefaultStation(session: KdsSession | null): string {
  if (!session) return 'all';

  if (session.role === 'admin' || session.role === 'expo') {
    return 'all';
  }

  // Return lowercased station name to match order_items.station values
  return session.stationName.toLowerCase();
}
