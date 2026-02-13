'use client';

import { useState, useCallback } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';

export type KdsDisplayMode = 'standard' | 'tablet' | 'tv' | 'expo';

export interface KdsModeParams {
  mode: KdsDisplayMode;
  station: string;
  columns: number;
  scrollInterval: number;
}

/** Parse KDS mode parameters from URL search params */
export function useKdsModeParams(): KdsModeParams {
  const searchParams = useSearchParams();

  const modeParam = searchParams.get('mode') || 'standard';
  const mode: KdsDisplayMode =
    modeParam === 'tv' ? 'tv' 
    : modeParam === 'tablet' ? 'tablet' 
    : modeParam === 'expo' ? 'expo'
    : 'standard';

  const station = searchParams.get('station') || 'all';
  const columns = Math.min(4, Math.max(2, parseInt(searchParams.get('columns') || '3', 10)));
  const scrollInterval = Math.max(3, parseInt(searchParams.get('scroll') || '8', 10));

  return { mode, station, columns, scrollInterval };
}

interface KdsModeSelectorProps {
  currentMode: KdsDisplayMode;
}

export default function KdsModeSelector({ currentMode }: KdsModeSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const switchMode = useCallback(
    (newMode: KdsDisplayMode) => {
      const params = new URLSearchParams(searchParams.toString());
      if (newMode === 'standard') {
        params.delete('mode');
      } else {
        params.set('mode', newMode);
      }
      const qs = params.toString();
      router.push(`${pathname}${qs ? `?${qs}` : ''}`);
      setIsOpen(false);
    },
    [router, pathname, searchParams]
  );

  // Only show settings gear in standard mode
  if (currentMode !== 'standard') return null;

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 rounded-lg bg-slate-800/60 text-slate-300 hover:bg-slate-700 backdrop-blur-sm transition-all min-w-[40px] min-h-[40px] flex items-center justify-center"
        title="Display mode settings"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </button>

      {isOpen && (
        <>
          {/* Backdrop */}
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />

          {/* Dropdown */}
          <div className="absolute right-0 top-full mt-2 z-50 bg-slate-800 border border-slate-700 rounded-xl shadow-xl min-w-[220px] overflow-hidden">
            <div className="px-4 py-2 border-b border-slate-700">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Display Mode
              </span>
            </div>

            <button
              onClick={() => switchMode('standard')}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-all ${
                currentMode === 'standard'
                  ? 'bg-indigo-600/20 text-indigo-400'
                  : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="2" y="3" width="20" height="14" rx="2" />
                <line x1="8" y1="21" x2="16" y2="21" />
                <line x1="12" y1="17" x2="12" y2="21" />
              </svg>
              <div>
                <p className="font-medium">Standard</p>
                <p className="text-xs text-slate-500">Desktop with keyboard shortcuts</p>
              </div>
            </button>

            <button
              onClick={() => switchMode('tablet')}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-all ${
                currentMode === 'tablet'
                  ? 'bg-indigo-600/20 text-indigo-400'
                  : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="4" y="2" width="16" height="20" rx="2" />
                <line x1="12" y1="18" x2="12.01" y2="18" />
              </svg>
              <div>
                <p className="font-medium">Tablet</p>
                <p className="text-xs text-slate-500">Touch-optimized, large targets</p>
              </div>
            </button>

            <button
              onClick={() => switchMode('tv')}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-all ${
                currentMode === 'tv'
                  ? 'bg-indigo-600/20 text-indigo-400'
                  : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="2" y="7" width="20" height="15" rx="2" />
                <polyline points="17 2 12 7 7 2" />
              </svg>
              <div>
                <p className="text-xs text-slate-500">Fullscreen, auto-scroll, read-only</p>
              </div>
            </button>

            <button
              onClick={() => switchMode('expo')}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-all ${
                currentMode === 'expo'
                  ? 'bg-indigo-600/20 text-indigo-400'
                  : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
              <div>
                <p className="font-medium">Expo Mode</p>
                <p className="text-xs text-slate-500">Pass management & traffic control</p>
              </div>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
