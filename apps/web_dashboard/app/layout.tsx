import type { Metadata } from 'next';
import Script from 'next/script';
import './globals.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import { ConfirmProvider } from './lib/confirm-context';
import { ToastProvider } from './lib/toast-context';
import { NotificationProvider } from './lib/notification-context';
import { WebSocketProvider } from './lib/websocket-context';
import { I18nProvider } from './lib/i18n-provider';

export const metadata: Metadata = {
  title: 'Urban Feast Enterprise Dashboard',
  description: 'Premium Restaurant Management System',
  viewport: {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 5,
    viewportFit: 'cover',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      {/*
        beforeInteractive emits a real blocking <script> tag in the HTML so that
        document.currentScript is set inside checkout.js. Using afterInteractive or
        dynamic injection sets document.currentScript=null, causing Razorpay to
        resolve its own chunk paths as /build/undefined → 403.
      */}
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="beforeInteractive"
      />
      <body className="font-sans antialiased bg-slate-950 text-white min-h-[100dvh]">
        <NotificationProvider>
          <WebSocketProvider>
            <ToastProvider>
              <ConfirmProvider>
                <I18nProvider>
                  {children}
                </I18nProvider>
              </ConfirmProvider>
            </ToastProvider>
          </WebSocketProvider>
        </NotificationProvider>
      </body>
    </html>
  );
}
