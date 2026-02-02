'use client';

import { createContext, useContext, useState, ReactNode, useRef } from 'react';

interface ConfirmOptions {
    title?: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    type?: 'danger' | 'warning' | 'info';
}

interface ConfirmContextType {
    confirm: (options: ConfirmOptions | string) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextType | null>(null);

export function useConfirm() {
    const context = useContext(ConfirmContext);
    if (!context) {
        throw new Error('useConfirm must be used within a ConfirmProvider');
    }
    return context;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
    const [isOpen, setIsOpen] = useState(false);
    const [options, setOptions] = useState<ConfirmOptions>({ message: '', type: 'info' });
    const resolver = useRef<((value: boolean) => void) | null>(null);

    const confirm = (opts: ConfirmOptions | string): Promise<boolean> => {
        if (typeof opts === 'string') {
            setOptions({ message: opts, type: 'info' });
        } else {
            setOptions({
                title: opts.title,
                message: opts.message,
                confirmText: opts.confirmText,
                cancelText: opts.cancelText,
                type: opts.type || 'info',
            });
        }
        setIsOpen(true);
        return new Promise((resolve) => {
            resolver.current = resolve;
        });
    };

    const handleConfirm = () => {
        setIsOpen(false);
        if (resolver.current) resolver.current(true);
    };

    const handleCancel = () => {
        setIsOpen(false);
        if (resolver.current) resolver.current(false);
    };

    return (
        <ConfirmContext.Provider value={{ confirm }}>
            {children}
            {isOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in p-4">
                    <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-scale-in">
                        <div className="p-6">
                            {options.title && (
                                <h3 className="text-xl font-bold text-white mb-2">{options.title}</h3>
                            )}
                            <p className="text-slate-300 text-lg">{options.message}</p>
                        </div>
                        <div className="bg-slate-800/50 p-4 flex justify-end gap-3 border-t border-slate-700">
                            <button
                                onClick={handleCancel}
                                className="px-5 py-2.5 rounded-xl text-slate-300 hover:bg-slate-700 transition font-medium"
                            >
                                {options.cancelText || 'Cancel'}
                            </button>
                            <button
                                onClick={handleConfirm}
                                className={`px-5 py-2.5 rounded-xl text-white font-bold transition shadow-lg ${options.type === 'danger'
                                        ? 'bg-red-600 hover:bg-red-700 shadow-red-500/20'
                                        : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/20'
                                    }`}
                            >
                                {options.confirmText || 'Confirm'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </ConfirmContext.Provider>
    );
}
