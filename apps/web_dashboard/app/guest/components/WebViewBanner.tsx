'use client';

import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';

function isWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    // Facebook / Messenger
    /FBAN|FBAV|FB_IAB/.test(ua) ||
    // Instagram
    /Instagram/.test(ua) ||
    // WhatsApp
    /WhatsApp/.test(ua) ||
    // TikTok
    /musical_ly|TikTok/.test(ua) ||
    // Line
    / Line\//.test(ua) ||
    // Snapchat
    /Snapchat/.test(ua) ||
    // Generic Android WebView (has "wv" token)
    /Android.*wv\b/.test(ua) ||
    // Older Android stock browser inside apps
    /\bAndroid\b.*\bVersion\/[\d.]+\b(?!.*\bChrome\b)/.test(ua)
  );
}

export default function WebViewBanner() {
  const [show, setShow] = useState(false);
  const [currentUrl, setCurrentUrl] = useState('');

  useEffect(() => {
    if (isWebView()) {
      setShow(true);
      setCurrentUrl(window.location.href);
    }
  }, []);

  if (!show) return null;

  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);

  const openInBrowser = () => {
    if (isIOS) {
      // Safari deep-link on iOS
      window.location.href = currentUrl.replace(/^https?:\/\//, 'googlechromes://');
      // Fallback: try x-safari
      setTimeout(() => {
        window.location.href = `x-safari-${currentUrl}`;
      }, 300);
    } else {
      // Android: Chrome intent
      const intentUrl = `intent://${currentUrl.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;end`;
      window.location.href = intentUrl;
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-950/95 backdrop-blur-sm flex items-center justify-center p-6">
      <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 max-w-sm w-full text-center shadow-2xl">
        <div className="text-4xl mb-4">🌐</div>
        <h2 className="text-white font-bold text-lg mb-2">Open in Browser</h2>
        <p className="text-slate-400 text-sm mb-6 leading-relaxed">
          For secure payments, please open this page in{' '}
          <span className="text-white font-medium">{isIOS ? 'Safari or Chrome' : 'Chrome'}</span>{' '}
          instead of your current app.
        </p>
        <button
          onClick={openInBrowser}
          className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors active:scale-95 mb-3"
        >
          <ExternalLink className="w-4 h-4" />
          Open in {isIOS ? 'Safari' : 'Chrome'}
        </button>
        <p className="text-slate-500 text-xs">
          Copy this link and paste it in your browser if the button doesn&apos;t work.
        </p>
        <div className="mt-2 bg-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 font-mono break-all select-all">
          {currentUrl}
        </div>
      </div>
    </div>
  );
}
