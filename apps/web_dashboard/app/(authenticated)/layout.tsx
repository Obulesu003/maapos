'use client';

import Sidebar from '../components/Sidebar';
import AuthCheck from '../../components/AuthCheck';

export default function AuthenticatedLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <>
            <Sidebar />
            <main className="flex-1 transition-all duration-300">
                <AuthCheck>
                    {children}
                </AuthCheck>
            </main>
        </>
    );
}
