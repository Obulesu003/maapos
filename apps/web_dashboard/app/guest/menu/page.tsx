'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Product, Category } from '../../lib/api';
import MenuGrid from '../../(authenticated)/pos/components/MenuGrid';
import CategoryPills from './components/CategoryPills';
import SearchBar from './components/SearchBar';
import Recommended from './components/Recommended';
import GuestMenuGrid from './components/GuestMenuGrid';
import { ShoppingBag, Loader2 } from 'lucide-react';

export default function GuestMenuPage() {
    const router = useRouter();

    const [products, setProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [cartCount, setCartCount] = useState(0);

    // UI State
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('');

    const [error, setError] = useState<string | null>(null);

    // Cart State lifted to Page
    const [cart, setCart] = useState<any[]>([]);

    useEffect(() => {
        let isMounted = true;

        // Load cart synchronously first (no race condition)
        const savedCart = localStorage.getItem('guest_cart');
        if (savedCart) {
            try {
                const items = JSON.parse(savedCart);
                if (Array.isArray(items)) {
                    setCart(items);
                    setCartCount(items.reduce((sum: number, item: any) => sum + (item.quantity || 0), 0));
                }
            } catch (e) {
                console.error("Cart parse error", e);
            }
        }

        async function loadData() {
            try {
                // Timeout promise to prevent hanging
                const timeoutPromise = new Promise((_, reject) =>
                    setTimeout(() => reject(new Error('Request timed out')), 10000)
                );

                // Both via server-side routes — service role key, no RLS issues
                const [prods, cats] = await Promise.race([
                    Promise.all([
                        fetch('/api/guest/products').then(r => r.json()),
                        fetch('/api/guest/categories').then(r => r.json()),
                    ]),
                    timeoutPromise
                ]) as [Product[], Category[]];

                if (isMounted) {
                    setProducts(prods || []);
                    const sorted = (cats || [])
                        .filter((c: Category) => c.isActive)
                        .sort((a, b) => {
                            const aIsCig = a.name.toLowerCase().includes('cigarette');
                            const bIsCig = b.name.toLowerCase().includes('cigarette');
                            if (aIsCig && !bIsCig) return -1;
                            if (bIsCig && !aIsCig) return 1;
                            return 0;
                        });
                    setCategories(sorted);
                    // Auto-select Cigarettes as default category
                    const cigCat = sorted.find((c: Category) => c.name.toLowerCase().includes('cigarette'));
                    if (cigCat) setSelectedCategory(cigCat.id);
                }
            } catch (err: any) {
                console.error('Failed to load menu:', err);
                if (isMounted) setError(err.message || 'Failed to load menu. Please try again.');
            } finally {
                if (isMounted) setIsLoading(false);
            }
        }

        loadData();

        return () => { isMounted = false; };
    }, []);

    const filteredProducts = useMemo(() => {
        return products.filter(p => {
            const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                p.description?.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesCategory = selectedCategory ? p.categoryId === selectedCategory : true;
            return matchesSearch && matchesCategory;
        });
    }, [products, searchQuery, selectedCategory]);

    const recommendedProducts = useMemo(() => {
        // Simple logic: Take top 5 items, or random
        // ideally backend would provide this
        return products.slice(0, 5);
    }, [products]);

    // Persist cart changes
    const updateCart = (newCart: any[]) => {
        setCart(newCart);
        setCartCount(newCart.reduce((sum: number, item: any) => sum + (item.quantity || 0), 0));
        localStorage.setItem('guest_cart', JSON.stringify(newCart));
    };

    const handleAddToCart = (product: Product, variant: 'pack' | 'piece' = 'pack') => {
        const minQty = product.guestMinQty || product.minOrderQty || 1;
        const maxQty = product.guestMaxQty ?? null;
        const currentCart = [...cart];
        const existingIndex = currentCart.findIndex((item: any) =>
            item.productId === product.id && (item.variant || 'pack') === variant
        );

        const price = variant === 'piece' ? (product.pricePerPiece || product.price) : product.price;
        const unitName = variant === 'piece' ? 'Loose' : 'Pack';

        if (existingIndex >= 0) {
            const newQty = Math.max(currentCart[existingIndex].quantity + 1, minQty);
            currentCart[existingIndex].quantity = maxQty !== null ? Math.min(newQty, maxQty) : newQty;
        } else {
            const effectiveQty = maxQty !== null ? Math.min(minQty, maxQty) : minQty;
            currentCart.push({
                productId: product.id,
                productName: `${product.name} (${unitName})`,
                baseName: product.name,
                unitPrice: price,
                quantity: effectiveQty,
                variant: variant,          // 'pack' or 'piece' — also the cart key
                saleUnit: variant,         // explicit sale unit for the API
                piecesPerPack: product.piecesPerPack || 1,
                categoryId: product.categoryId,
                nightSurcharge: product.nightSurcharge || 0,
                isVeg: product.isVeg
            });
        }
        updateCart(currentCart);
    };

    const handleUpdateQuantity = (productId: string, variant: string, delta: number) => {
        const currentCart = [...cart];
        const index = currentCart.findIndex((item: any) =>
            item.productId === productId && (item.variant || 'pack') === variant
        );

        if (index >= 0) {
            const newQty = currentCart[index].quantity + delta;
            const prod = products.find(p => p.id === productId);
            const itemMinQty = prod?.guestMinQty || prod?.minOrderQty || 1;
            const itemMaxQty = prod?.guestMaxQty ?? null;
            if (newQty <= 0) {
                currentCart.splice(index, 1);
            } else {
                let capped = Math.max(newQty, itemMinQty);
                if (itemMaxQty !== null) capped = Math.min(capped, itemMaxQty);
                currentCart[index].quantity = capped;
            }
            updateCart(currentCart);
        }
    };

    const getItemQuantity = (productId: string, variant: string) => {
        const item = cart.find((i: any) => i.productId === productId && (i.variant || 'pack') === variant);
        return item ? item.quantity : 0;
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-screen text-indigo-400">
                <Loader2 className="w-8 h-8 animate-spin" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex flex-col items-center justify-center h-screen text-slate-400 p-4 text-center">
                <div className="mb-4 text-rose-500 font-bold">⚠️ Error</div>
                <p>{error}</p>
                <button
                    onClick={() => window.location.reload()}
                    className="mt-4 px-4 py-2 bg-slate-800 rounded-lg hover:bg-slate-700"
                >
                    Retry
                </button>
            </div>
        );
    }

    return (
        <div className="relative pb-24 bg-slate-900 min-h-screen">
            {/* Header */}
            <div className="bg-slate-900/95 backdrop-blur-md p-4 sticky top-0 z-20 border-b border-white/5">
                <h1 className="text-xl font-bold text-white">Guest Menu</h1>
                <p className="text-xs text-slate-400">Order for Pickup / Delivery</p>

                <div className="mt-4">
                    <SearchBar value={searchQuery} onChange={setSearchQuery} />
                    <CategoryPills
                        categories={categories}
                        selectedId={selectedCategory}
                        onSelect={setSelectedCategory}
                    />
                </div>
            </div>

            <div className="p-4">
                {/* Recommended Section (Only show if no filters active) */}
                {!searchQuery && !selectedCategory && (
                    <Recommended products={recommendedProducts} onAdd={handleAddToCart} />
                )}

                {/* Main Grid */}
                {filteredProducts.length === 0 ? (
                    <div className="text-center py-12 text-slate-500">
                        <p>No items found</p>
                        <button
                            onClick={() => { setSearchQuery(''); setSelectedCategory(''); }}
                            className="text-indigo-400 text-sm mt-2"
                        >
                            Clear filters
                        </button>
                    </div>
                ) : (

                    <GuestMenuGrid
                        products={filteredProducts}
                        onAdd={handleAddToCart}
                        onUpdateQuantity={handleUpdateQuantity}
                        getItemQuantity={getItemQuantity}
                    />
                )}
            </div>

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
                        <span className="opacity-90 text-sm font-medium">Checkout →</span>
                    </button>
                </div>
            )}
        </div>
    );
}
