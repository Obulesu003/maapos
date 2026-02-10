'use client';

/**
 * KDS Audio Utility
 * Generates distinct notification tones using the Web Audio API.
 * Falls back gracefully when Audio API is unavailable.
 */

export type KdsSoundEvent = 'new_order' | 'rush_order' | 'overdue' | 'order_ready';

const STORAGE_KEY_VOLUME = 'maa_kds_volume';
const STORAGE_KEY_MUTE = 'maa_kds_muted';

// Sound definitions: each event gets a distinct tone signature
interface ToneConfig {
  frequencies: number[];
  durations: number[];
  type: OscillatorType;
  gain: number;
}

const TONE_CONFIGS: Record<KdsSoundEvent, ToneConfig> = {
  // New order: two-tone ascending chime (friendly, attention-getting)
  new_order: {
    frequencies: [523, 659, 784],
    durations: [0.15, 0.15, 0.3],
    type: 'sine',
    gain: 0.4,
  },
  // Rush order: urgent rapid triple beep (higher pitch, faster)
  rush_order: {
    frequencies: [880, 880, 1047],
    durations: [0.1, 0.1, 0.2],
    type: 'square',
    gain: 0.35,
  },
  // Overdue: low warning pulse (slow, ominous)
  overdue: {
    frequencies: [330, 294, 262],
    durations: [0.25, 0.25, 0.4],
    type: 'sawtooth',
    gain: 0.3,
  },
  // Order ready: pleasant success ding (bright, uplifting)
  order_ready: {
    frequencies: [659, 784, 1047],
    durations: [0.12, 0.12, 0.35],
    type: 'sine',
    gain: 0.35,
  },
};

// MP3 file paths (used when real files are available)
const MP3_PATHS: Record<KdsSoundEvent, string> = {
  new_order: '/sounds/new-order.mp3',
  rush_order: '/sounds/rush-order.mp3',
  overdue: '/sounds/overdue.mp3',
  order_ready: '/sounds/order-ready.mp3',
};

let audioContextInstance: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioContextInstance) {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioContextInstance = new AudioCtx();
    } catch {
      return null;
    }
  }
  return audioContextInstance;
}

/** Play a synthesized tone using the Web Audio API */
function playTone(event: KdsSoundEvent, volume: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  // Resume context if suspended (browser autoplay policy)
  if (ctx.state === 'suspended') {
    ctx.resume();
  }

  const config = TONE_CONFIGS[event];
  let offset = ctx.currentTime;

  for (let i = 0; i < config.frequencies.length; i++) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = config.type;
    osc.frequency.value = config.frequencies[i];

    gain.gain.setValueAtTime(config.gain * volume, offset);
    // Fade out at end of each note
    gain.gain.exponentialRampToValueAtTime(0.001, offset + config.durations[i]);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(offset);
    osc.stop(offset + config.durations[i]);

    offset += config.durations[i];
  }
}

/** Try to play the MP3 file, fall back to Web Audio API tone */
async function playMp3OrFallback(event: KdsSoundEvent, volume: number): Promise<void> {
  const path = MP3_PATHS[event];

  try {
    const audio = new Audio(path);
    audio.volume = volume;
    await audio.play();
  } catch {
    // MP3 not available or blocked — fall back to synthesized tone
    playTone(event, volume);
  }
}

// --- Public API ---

export function getVolume(): number {
  if (typeof window === 'undefined') return 0.7;
  const stored = localStorage.getItem(STORAGE_KEY_VOLUME);
  return stored !== null ? parseFloat(stored) : 0.7;
}

export function setVolume(v: number): void {
  const clamped = Math.max(0, Math.min(1, v));
  localStorage.setItem(STORAGE_KEY_VOLUME, String(clamped));
}

export function isMuted(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(STORAGE_KEY_MUTE) === 'true';
}

export function setMuted(muted: boolean): void {
  localStorage.setItem(STORAGE_KEY_MUTE, String(muted));
}

/**
 * Play a KDS notification sound.
 * Respects mute and volume settings from localStorage.
 */
export function playKdsSound(event: KdsSoundEvent): void {
  if (isMuted()) return;
  const volume = getVolume();
  if (volume <= 0) return;

  playMp3OrFallback(event, volume);
}

/**
 * Play a raw tone (for testing/preview in settings UI).
 */
export function previewSound(event: KdsSoundEvent, volume?: number): void {
  playTone(event, volume ?? getVolume());
}
