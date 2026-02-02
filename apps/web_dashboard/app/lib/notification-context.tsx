'use client';

import { createContext, useContext, useState, useCallback, useRef, ReactNode, useEffect } from 'react';

interface NotificationSound {
  id: string;
  name: string;
  url: string;
}

interface NotificationContextType {
  playSound: (soundId: string) => void;
  isSoundEnabled: boolean;
  toggleSound: () => void;
  showNotification: (title: string, body: string, soundId?: string) => void;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return context;
}

// Sound effects (embedded as base64 for simplicity)
const SOUNDS: NotificationSound[] = [
  { id: 'new_order', name: 'New Order', url: '/sounds/new-order.mp3' },
  { id: 'order_ready', name: 'Order Ready', url: '/sounds/order-ready.mp3' },
  { id: 'alert', name: 'Alert', url: '/sounds/alert.mp3' },
];

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [isSoundEnabled, setIsSoundEnabled] = useState(true);
  const [hasPermission, setHasPermission] = useState(false);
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
  }, []);

  const playSound = useCallback((soundId: string) => {
    if (!isSoundEnabled || !audioRef.current) return;

    const sound = SOUNDS.find(s => s.id === soundId);
    if (!sound) return;

    // Play a simple beep if audio file doesn't exist
    try {
      audioRef.current.src = sound.url;
      audioRef.current.play().catch(() => {
        // Fallback: Use Web Audio API for a simple beep
        playBeep();
      });
    } catch {
      playBeep();
    }
  }, [isSoundEnabled]);

  const playBeep = useCallback(() => {
    try {
      const audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.frequency.value = 800;
      oscillator.type = 'sine';
      gainNode.gain.value = 0.3;

      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.2);
    } catch (e) {
      console.log('Audio not available');
    }
  }, []);

  const toggleSound = useCallback(() => {
    setIsSoundEnabled(prev => {
      const newValue = !prev;
      localStorage.setItem('maa_sound_enabled', String(newValue));
      return newValue;
    });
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
      showNotification 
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
      {isSoundEnabled ? '🔔' : '🔕'}
    </button>
  );
}
