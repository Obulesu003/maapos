import { useCallback, useEffect, useRef, useState } from 'react';

export function useKdsVoice(enabled: boolean = true) {
  const [hasSpoken, setHasSpoken] = useState<Set<string>>(new Set());
  const synth = useRef<SpeechSynthesis | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      synth.current = window.speechSynthesis;
    }
  }, []);

  const announce = useCallback((text: string, id?: string) => {
    if (!enabled || !synth.current) return;
    
    // Prevent duplicate announcements for the same ID
    if (id) {
        if (hasSpoken.has(id)) return;
        setHasSpoken(prev => new Set(prev).add(id));
    }

    // Cancel current speech to speak new urgent message immediately? 
    // Or queue? Default behavior is queue.
    
    const utterance = new SpeechSynthesisUtterance(text);
    // utterance.lang = 'en-US'; // Use browser default or config
    utterance.rate = 1.1; // Slightly faster
    synth.current.speak(utterance);
  }, [enabled, hasSpoken]);

  return { announce };
}
