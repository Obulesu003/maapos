import WebViewBanner from './components/WebViewBanner';

export default function GuestLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="min-h-screen bg-slate-950 text-white flex flex-col">
            {/* Blocks checkout in WebView browsers (WhatsApp, Instagram, etc.) */}
            <WebViewBanner />
            {/* Razorpay script is loaded in root layout with beforeInteractive strategy */}
            <main className="flex-1 w-full max-w-md mx-auto bg-slate-950 shadow-2xl min-h-screen border-x border-white/5">
                {children}
            </main>
        </div>
    );
}
