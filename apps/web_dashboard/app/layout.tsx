import type { Metadata } from 'next';
import './globals.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import { ConfirmProvider } from './lib/confirm-context';
import { ToastProvider } from './lib/toast-context';
import { NotificationProvider } from './lib/notification-context';
import { AuthProvider } from './lib/auth-context';

export const metadata: Metadata = {
  title: 'Urban Feast Enterprise Dashboard',
  description: 'Premium Restaurant Management System',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans antialiased bg-slate-950 text-white min-h-screen">
        <AuthProvider>
          <NotificationProvider>
            <ToastProvider>
              <ConfirmProvider>
                {children}
              </ConfirmProvider>
            </ToastProvider>
          </NotificationProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
