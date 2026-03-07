/** @type {import('next').NextConfig} */

const isCapacitorBuild = process.env.CAPACITOR_BUILD === '1';

const nextConfig = {
    // Enable static export only for Capacitor builds
    ...(isCapacitorBuild && { output: 'export' }),
    // Don't bundle these packages — they use native Node.js modules incompatible with webpack bundling.
    // Note: Next.js 14.x uses experimental.serverComponentsExternalPackages;
    //       Next.js 15+ moved it to the top-level serverExternalPackages.
    experimental: {
        serverComponentsExternalPackages: ['pdfjs-dist', '@react-pdf/renderer'],
    },
    eslint: {
        // Warning: This allows production builds to successfully complete even if
        // your project has ESLint errors.
        ignoreDuringBuilds: true,
    },
    typescript: {
        // !! WARN !!
        // Dangerously allow production builds to successfully complete even if
        // your project has type errors.
        ignoreBuildErrors: true,
    },
    images: {
        // Static export requires unoptimized images (no server-side optimization)
        ...(isCapacitorBuild && { unoptimized: true }),
        remotePatterns: [
            {
                protocol: 'https',
                hostname: '**',  // Allow all HTTPS image sources (product images from various CDNs)
            },
            {
                protocol: 'http',
                hostname: 'localhost',
            },
        ],
    },
    // headers() is not supported with static export, only include for server builds
    ...(!isCapacitorBuild && {
        async headers() {
            return [
                {
                    // Apply security headers to all routes
                    source: '/:path*',
                    headers: [
                        {
                            key: 'X-Frame-Options',
                            value: 'DENY',
                        },
                        {
                            key: 'X-Content-Type-Options',
                            value: 'nosniff',
                        },
                        {
                            key: 'Referrer-Policy',
                            value: 'strict-origin-when-cross-origin',
                        },
                        {
                            key: 'X-XSS-Protection',
                            value: '1; mode=block',
                        },
                        {
                            key: 'Strict-Transport-Security',
                            value: 'max-age=63072000; includeSubDomains; preload',
                        },
                        {
                            key: 'Content-Security-Policy',
                            value: [
                                "default-src 'self'",
                                "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://checkout.razorpay.com",
                                "style-src 'self' 'unsafe-inline'",
                                "img-src 'self' data: blob: https:",
                                "font-src 'self' data:",
                                "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.razorpay.com https://checkout.razorpay.com",
                                "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com",
                                "object-src 'none'",
                                "base-uri 'self'",
                                "form-action 'self'",
                            ].join('; '),
                        },
                        {
                            key: 'Permissions-Policy',
                            value: 'camera=(), microphone=(), geolocation=()',
                        },
                    ],
                },
            ];
        },
    }),
}

module.exports = nextConfig
