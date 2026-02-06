'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getProducts, getCategories, Product, Category } from '../../../lib/api';
import MenuGrid from '../../../pos/components/MenuGrid';
import { ShoppingBag, Loader2 } from 'lucide-react';

export default function GuestMenuPage() {
    const params = useParams();
    const router = useRouter();
    const tableId = params.tableId as string;

    const [products, setProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [cartCount, setCartCount] = useState(0);

    useEffect(() => {
        loadData();
        // Load cart count locally
        const savedCart = localStorage.getItem('guest_cart');
        if (savedCart) {
            const items = JSON.parse(savedCart);
            setCartCount(items.reduce((sum: number, item: any) => sum + item.quantity, 0));
        }
    }, []);

    async function loadData() {
        try {
            const [prods, cats] = await Promise.all([
                getProducts(),
                getCategories()
            ]);
            setProducts(prods);
            setCategories(cats.filter((c: Category) => c.isActive));
        } catch (err) {
            console.error('Failed to load menu:', err);
        } finally {
            setIsLoading(false);
        }
    }

    const handleAddToCart = (product: Product) => {
        // Add to LocalStorage Cart
        const currentCart = JSON.parse(localStorage.getItem('guest_cart') || '[]');
        const existingIndex = currentCart.findIndex((item: any) => item.productId === product.id);

        if (existingIndex >= 0) {
            currentCart[existingIndex].quantity += 1;
        } else {
            currentCart.push({
                productId: product.id,
                productName: product.name,
                unitPrice: product.price, // Fixed property name
                quantity: 1,
                // Default minimal fields
            });
        }

        localStorage.setItem('guest_cart', JSON.stringify(currentCart));

        // Update count
        setCartCount(prev => prev + 1);
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-screen text-indigo-400">
                <Loader2 className="w-8 h-8 animate-spin" />
            </div>
        );
    }

    return (
        <div className="relative pb-24">
            {/* Header */}
            <div className="bg-slate-900/80 backdrop-blur-md p-4 sticky top-0 z-20 border-b border-white/5">
                <h1 className="text-lg font-bold text-white">Guest Menu</h1>
                <p className="text-xs text-slate-400">Table #{tableId}</p>
            </div>

            {/* Menu Grid */}
            <MenuGrid
                products={products}
                categories={categories}
                onAddToCart={handleAddToCart}
                getItemQuantity={() => 0} // Sync with cart later if needed
            />

            {/* Floating Cart Button */}
            {cartCount > 0 && (
                <div className="fixed bottom-6 left-0 right-0 px-6 z-50 flex justify-center">
                    <button
                        onClick={() => router.push('/guest/cart')}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white shadow-xl shadow-indigo-600/30 rounded-2xl p-4 w-full max-w-sm flex items-center justify-between transition-all active:scale-95"
                    >
                        <div className="flex items-center gap-3">
                            <div className="bg-white/20 px-2 py-1 rounded-lg text-sm font-bold">
                                {cartCount}
                            </div>
                            <span className="font-semibold">View Order</span>
                        </div>
                        <ShoppingBag className="w-5 h-5 opacity-80" />
                    </button>
                </div>
            )}
        </div>
    );
}
