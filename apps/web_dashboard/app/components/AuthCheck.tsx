"use client";

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';

export default function AuthCheck({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();
    const [authorized, setAuthorized] = useState(false);

    useEffect(() => {
        // Skip check for login page
        if (pathname === '/login') {
            setAuthorized(true);
            return;
        }

        const token = localStorage.getItem('maa_token');

        if (!token) {
            router.push('/login');
        } else {
            // Check for restricted roles
            try {
                const userStr = localStorage.getItem('maa_user');
                if (userStr) {
                    const user = JSON.parse(userStr);
                    const role = user.role;

                    // Strict POS Lock for Waiters & Staff
                    if ((role === 'waiter' || role === 'staff') && pathname !== '/pos') {
                        router.replace('/pos');
                        return;
                    }
                }
            } catch (e) {
                console.error('Error parsing user in AuthCheck', e);
            }

            setAuthorized(true);
        }
    }, [pathname, router]);

    // Prevent flash of protected content
    if (!authorized && pathname !== '/login') {
        return null; // or a loading spinner
    }

    return <>{children}</>;
}
