'use client';

import { useEffect, useState, ReactNode } from 'react';
import { initI18n } from './i18n';

export function I18nProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initI18n().then(() => setReady(true));
  }, []);

  // Render children immediately — translations load async but app doesn't block
  return <>{children}</>;
}
