/**
 * Service Worker Registration
 *
 * Registers the service worker in production environments only.
 * Handles registration errors gracefully without breaking the app.
 */

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof navigator !== 'undefined';
}

function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

/**
 * Register the MAA POS service worker.
 *
 * - Only runs in the browser (SSR-safe).
 * - Only registers in production builds.
 * - Returns the ServiceWorkerRegistration on success, or null on failure / skip.
 */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!isBrowser()) return null;
  if (!isProduction()) {
    console.log('[SW] Skipping service worker registration in development');
    return null;
  }
  if (!('serviceWorker' in navigator)) {
    console.warn('[SW] Service workers are not supported in this browser');
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
    });

    registration.addEventListener('updatefound', () => {
      const newWorker = registration.installing;
      if (newWorker) {
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'activated') {
            console.log('[SW] New service worker activated');
          }
        });
      }
    });

    console.log('[SW] Service worker registered successfully');
    return registration;
  } catch (err) {
    console.error('[SW] Service worker registration failed:', err);
    return null;
  }
}
