'use client';

import Sidebar from '../components/Sidebar';
import AuthCheck from '../components/AuthCheck';

export default function AuthenticatedLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <AuthCheck>
            <div className="flex min-h-screen">
                <Sidebar />
                <main className="flex-1 transition-all duration-300">
                    {children}
                </main>
            </div>
        </AuthCheck>
    );
}
