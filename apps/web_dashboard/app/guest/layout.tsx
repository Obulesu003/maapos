import Script from 'next/script';

export default function GuestLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="min-h-screen bg-slate-950 text-white flex flex-col">
            {/*
              Load Razorpay as a real browser <script> tag so document.currentScript
              is available inside checkout.js. Dynamic injection (createElement) sets
              document.currentScript=null, causing Razorpay to resolve chunk paths as
              /build/undefined and getting a 403.
            */}
            <Script
                src="https://checkout.razorpay.com/v1/checkout.js"
                strategy="afterInteractive"
            />
            <main className="flex-1 w-full max-w-md mx-auto bg-slate-950 shadow-2xl min-h-screen border-x border-white/5">
                {children}
            </main>
        </div>
    );
}
