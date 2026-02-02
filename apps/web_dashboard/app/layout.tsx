import type { Metadata } from 'next';
import './globals.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import Sidebar from './components/Sidebar';
import AuthCheck from '../components/AuthCheck';
import { ConfirmProvider } from './lib/confirm-context';
import { ToastProvider } from './lib/toast-context';
import { NotificationProvider } from './lib/notification-context';
import { WebSocketProvider } from './lib/websocket-context';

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
      <body className="flex font-sans antialiased bg-slate-950 text-white min-h-screen">
        <NotificationProvider>
          <WebSocketProvider>
            <ToastProvider>
              <ConfirmProvider>
                <Sidebar />
                <main className="flex-1 transition-all duration-300">
                  <AuthCheck>
                    {children}
                  </AuthCheck>
                </main>
              </ConfirmProvider>
            </ToastProvider>
          </WebSocketProvider>
        </NotificationProvider>
      </body>
    </html>
  );
}
