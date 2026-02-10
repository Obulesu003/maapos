'use client';

import { createContext, useContext, useState, useCallback, useRef, ReactNode, useEffect } from 'react';
import { playKdsSound, getVolume, setVolume, isMuted, setMuted, type KdsSoundEvent } from './kds-audio';

interface NotificationSound {
  id: string;
  name: string;
  url: string;
  kdsEvent?: KdsSoundEvent;
}

interface NotificationContextType {
  playSound: (soundId: string) => void;
  isSoundEnabled: boolean;
  toggleSound: () => void;
  showNotification: (title: string, body: string, soundId?: string) => void;
  volume: number;
  setVolume: (v: number) => void;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return context;
}

// Sound registry: maps sound IDs to MP3 paths and KDS audio events
const SOUNDS: NotificationSound[] = [
  { id: 'new_order', name: 'New Order', url: '/sounds/new-order.mp3', kdsEvent: 'new_order' },
  { id: 'rush_order', name: 'Rush Order', url: '/sounds/rush-order.mp3', kdsEvent: 'rush_order' },
  { id: 'overdue', name: 'Overdue', url: '/sounds/overdue.mp3', kdsEvent: 'overdue' },
  { id: 'order_ready', name: 'Order Ready', url: '/sounds/order-ready.mp3', kdsEvent: 'order_ready' },
  { id: 'alert', name: 'Alert', url: '/sounds/alert.mp3' },
];

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [isSoundEnabled, setIsSoundEnabled] = useState(true);
  const [hasPermission, setHasPermission] = useState(false);
  const [currentVolume, setCurrentVolume] = useState(0.7);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // Check notification permission
    if ('Notification' in window) {
      setHasPermission(Notification.permission === 'granted');
    }

    // Initialize audio element
    audioRef.current = new Audio();

    // Load sound preference
    const savedPref = localStorage.getItem('maa_sound_enabled');
    if (savedPref !== null) {
      setIsSoundEnabled(savedPref === 'true');
    }

    // Load volume and mute from kds-audio storage
    setCurrentVolume(getVolume());
    if (isMuted()) {
      setIsSoundEnabled(false);
    }
  }, []);

  const playSound = useCallback((soundId: string) => {
    if (!isSoundEnabled) return;

    const sound = SOUNDS.find(s => s.id === soundId);
    if (!sound) return;

    // Use KDS audio system for KDS events (distinct tones with fallback)
    if (sound.kdsEvent) {
      playKdsSound(sound.kdsEvent);
      return;
    }

    // Legacy path for non-KDS sounds
    if (!audioRef.current) return;
    try {
      audioRef.current.src = sound.url;
      audioRef.current.volume = currentVolume;
      audioRef.current.play().catch(() => {
        playBeep();
      });
    } catch {
      playBeep();
    }
  }, [isSoundEnabled, currentVolume]);

  const playBeep = useCallback(() => {
    try {
      const audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.frequency.value = 800;
      oscillator.type = 'sine';
      gainNode.gain.value = 0.3 * currentVolume;

      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.2);
    } catch {
      // Audio not available
    }
  }, [currentVolume]);

  const toggleSound = useCallback(() => {
    setIsSoundEnabled(prev => {
      const newValue = !prev;
      localStorage.setItem('maa_sound_enabled', String(newValue));
      setMuted(!newValue);
      return newValue;
    });
  }, []);

  const handleSetVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setCurrentVolume(clamped);
    setVolume(clamped);
  }, []);

  const showNotification = useCallback((title: string, body: string, soundId?: string) => {
    // Play sound
    if (soundId) {
      playSound(soundId);
    }

    // Show browser notification if permitted
    if (hasPermission && 'Notification' in window) {
      new Notification(title, {
        body,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
      });
    }
  }, [hasPermission, playSound]);

  return (
    <NotificationContext.Provider value={{
      playSound,
      isSoundEnabled,
      toggleSound,
      showNotification,
      volume: currentVolume,
      setVolume: handleSetVolume,
    }}>
      {children}
    </NotificationContext.Provider>
  );
}

// Hook for requesting notification permission
export function useRequestNotificationPermission() {
  const [permission, setPermission] = useState<NotificationPermission>('default');

  useEffect(() => {
    if ('Notification' in window) {
      setPermission(Notification.permission);
    }
  }, []);

  const requestPermission = useCallback(async () => {
    if ('Notification' in window) {
      const result = await Notification.requestPermission();
      setPermission(result);
      return result;
    }
    return 'denied' as NotificationPermission;
  }, []);

  return { permission, requestPermission };
}

// Sound toggle button component
export function SoundToggle() {
  const { isSoundEnabled, toggleSound } = useNotifications();

  return (
    <button
      onClick={toggleSound}
      className={`p-2 rounded-lg transition-all ${
        isSoundEnabled
          ? 'bg-indigo-600/20 text-indigo-400'
          : 'bg-slate-800 text-slate-500'
      }`}
      title={isSoundEnabled ? 'Sound On' : 'Sound Off'}
    >
      {isSoundEnabled ? (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
      ) : (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>
      )}
    </button>
  );
}

// Volume control component for KDS settings
export function VolumeControl() {
  const { volume, setVolume: updateVolume, isSoundEnabled } = useNotifications();

  return (
    <div className="flex items-center gap-3">
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400 flex-shrink-0">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
      </svg>
      <input
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={volume}
        onChange={(e) => updateVolume(parseFloat(e.target.value))}
        disabled={!isSoundEnabled}
        className="flex-1 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 disabled:opacity-40"
      />
      <span className="text-xs text-slate-400 w-8 text-right">
        {Math.round(volume * 100)}%
      </span>
    </div>
  );
}
