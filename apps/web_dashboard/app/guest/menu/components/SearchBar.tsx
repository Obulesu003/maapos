'use client';

import { Search } from 'lucide-react';

interface SearchBarProps {
    value: string;
    onChange: (value: string) => void;
}

export default function SearchBar({ value, onChange }: SearchBarProps) {
    return (
        <div className="relative mb-4">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-slate-400" />
            </div>
            <input
                type="text"
                className="block w-full pl-10 pr-3 py-3 border border-slate-700 rounded-xl leading-5 bg-slate-800 text-white placeholder-slate-400 focus:outline-none focus:bg-slate-700 focus:ring-1 focus:ring-indigo-500 transition-colors"
                placeholder="Search for dishes..."
                value={value}
                onChange={(e) => onChange(e.target.value)}
            />
        </div>
    );
}
