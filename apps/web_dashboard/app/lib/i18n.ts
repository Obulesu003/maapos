/**
 * Lightweight i18n system for MAA POS.
 * No heavy dependencies — just a locale store + key lookup with parameter interpolation.
 */

export type Locale = 'en' | 'hi';

const translations: Record<Locale, Record<string, string>> = {
  en: {},
  hi: {},
};

let currentLocale: Locale = 'en';

export function setLocale(locale: Locale) {
  currentLocale = locale;
  if (typeof window !== 'undefined') {
    localStorage.setItem('maa_locale', locale);
  }
}

export function getLocale(): Locale {
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('maa_locale') as Locale | null;
    if (stored && (stored === 'en' || stored === 'hi')) {
      currentLocale = stored;
    }
  }
  return currentLocale;
}

/**
 * Translate a key with optional parameter interpolation.
 * Parameters use {name} syntax: t('cart.items', { count: 5 }) => "5 items"
 */
export function t(key: string, params?: Record<string, string | number>): string {
  let text = translations[currentLocale][key] || translations['en'][key] || key;
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      text = text.replace(`{${k}}`, String(v));
    });
  }
  return text;
}

/**
 * Load translations for a locale. Merges with existing translations.
 */
export function loadTranslations(locale: Locale, data: Record<string, string>) {
  translations[locale] = { ...translations[locale], ...data };
}

/**
 * Initialize i18n by loading both locale files.
 * Call once at app startup.
 */
export async function initI18n() {
  try {
    const [en, hi] = await Promise.all([
      import('../../../messages/en.json').then((m) => m.default),
      import('../../../messages/hi.json').then((m) => m.default),
    ]);
    loadTranslations('en', en);
    loadTranslations('hi', hi);
    getLocale(); // Restore saved locale
  } catch (e) {
    console.warn('Failed to load translations:', e);
  }
}
