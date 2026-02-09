'use client';

import { Category } from '../../../lib/api';

interface CategoryPillsProps {
    categories: Category[];
    selectedId: string;
    onSelect: (id: string) => void;
}

export default function CategoryPills({ categories, selectedId, onSelect }: CategoryPillsProps) {
    return (
        <div className="flex overflow-x-auto gap-2 pb-4 -mx-4 px-4 scrollbar-hide">
            <button
                onClick={() => onSelect('')}
                className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-colors ${selectedId === ''
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-300 border border-slate-700 hover:border-slate-600'
                    }`}
            >
                All Items
            </button>
            {categories.map((category) => (
                <button
                    key={category.id}
                    onClick={() => onSelect(category.id)}
                    className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-colors ${selectedId === category.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800 text-slate-300 border border-slate-700 hover:border-slate-600'
                        }`}
                >
                    {category.name}
                </button>
            ))}
        </div>
    );
}
