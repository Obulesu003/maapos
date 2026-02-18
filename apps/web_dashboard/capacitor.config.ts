import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.maa.pos',
  appName: 'Maa POS',
  webDir: 'out',
  server: {
    // Use https scheme so Supabase and other APIs don't block requests
    // from the WebView origin. Android WebView defaults to file:// which
    // causes CORS and fetch failures.
    androidScheme: 'https',
    // Allow mixed content for development
    allowNavigation: ['nmncckfvrmqraupkfqgm.supabase.co'],
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: true,
      launchFadeOutDuration: 500,
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      backgroundColor: '#ffffff',
      splashFullScreen: true,
      splashImmersive: true,
    },
  },
};

export default config;
