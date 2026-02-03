'use client';

import { useState, useEffect } from 'react';
import { getProducts, getTables, createOrder, getCustomers, getCategories, Product, Table, Customer, OrderItem, CreateOrderRequest, Modifier, Category } from '../lib/api';
import { supabase } from '../lib/supabaseClient';
import MenuGrid from './components/MenuGrid';
import Cart from './components/Cart';
import OrderActions from './components/OrderActions';
import CustomerSearchDialog from './components/dialogs/CustomerSearchDialog';
import DiscountDialog from './components/dialogs/DiscountDialog';
import ModifierDialog from './components/dialogs/ModifierDialog';
import ReceiptDialog from './components/dialogs/ReceiptDialog';
import PaymentDialog from './components/dialogs/PaymentDialog';
import UnitSelectionDialog from './components/dialogs/UnitSelectionDialog';

export interface CartItem extends OrderItem {
  id: string;
}

import { useRouter } from 'next/navigation';

// Night pricing badge component - shows when surcharge is active
function NightPricingBadge() {
  const [isNightTime, setIsNightTime] = useState(false);

  useEffect(() => {
    const checkNightTime = () => {
      const hour = new Date().getHours();
      setIsNightTime(hour >= 0 && hour < 6); // 12AM to 6AM
    };

    checkNightTime();
    const interval = setInterval(checkNightTime, 60000); // Check every minute
    return () => clearInterval(interval);
  }, []);

  if (!isNightTime) return null;

  return (
    <div className="flex items-center gap-2 bg-purple-500/20 border border-purple-500/50 rounded-lg px-3 py-2 animate-pulse">
      <span className="text-xl">🌙</span>
      <div>
        <span className="text-purple-400 font-medium text-sm">Night Rate Active</span>
        <span className="text-purple-300 text-xs block">12AM - 6AM surcharge</span>
      </div>
    </div>
  );
}

export default function POSPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [orderType, setOrderType] = useState<'dine_in' | 'takeaway' | 'delivery'>('dine_in');
  const [discount, setDiscount] = useState<{ type: 'percentage' | 'fixed'; value: number } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCustomerDialog, setShowCustomerDialog] = useState(false);
  const [showDiscountDialog, setShowDiscountDialog] = useState(false);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [showMobileCart, setShowMobileCart] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showModifierDialog, setShowModifierDialog] = useState(false);
  const [selectedProductForModifiers, setSelectedProductForModifiers] = useState<Product | null>(null);
  const [lastOrder, setLastOrder] = useState<any>(null);
  const [showUnitDialog, setShowUnitDialog] = useState(false);
  const [selectedProductForUnit, setSelectedProductForUnit] = useState<Product | null>(null);
  const [isNightTime, setIsNightTime] = useState(false); // Global Night State

  // Pending action for post-customer-selection (e.g. open payment dialog or submit order)
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  console.log('POS Page Render: isLoading', isLoading, 'products', products.length, 'categories', categories.length);

  useEffect(() => {
    console.log('POS Page Mounted');
    loadData();

    // Check Night Time Logic (12 AM - 6 AM)
    const checkNight = () => {
      const h = new Date().getHours();
      // NOTE: User reported "already night" at 2 AM. Range 0-6 covers this.
      setIsNightTime(h >= 0 && h < 6);
    };
    checkNight();
    checkNight();

    // Realtime Updates
    const channel = supabase
      .channel('pos-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products' },
        (payload) => {
          console.log('Realtime update (Products):', payload);
          loadData();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'categories' },
        (payload) => {
          console.log('Realtime update (Categories):', payload);
          loadData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  async function loadData() {
    try {
      console.log('Loading Data...');
      setIsLoading(true);
      const [productsData, tablesData, categoriesData] = await Promise.all([
        getProducts(),
        getTables(),
        getCategories()
      ]);
      console.log('Data Loaded:', { p: productsData.length, t: tablesData.length, c: categoriesData.length });
      setProducts(productsData);
      setTables(tablesData);
      setCategories(categoriesData);
    } catch (err) {
      console.error('Load Error:', err);
      setError('Failed to load data: ' + (err as any).message);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleProductClick(product: Product) {
    addToCart(product);
  }

  function handleLogout() {
    if (confirm('Are you sure you want to logout?')) {
      localStorage.removeItem('maa_token');
      localStorage.removeItem('maa_user');
      window.location.href = '/login';
    }
  }

  // Intercepts an action to ensure customer is selected (optional but prompted)
  function checkCustomerAndProceed(action: () => void) {
    if (selectedCustomer) {
      action();
    } else {
      setPendingAction(() => action);
      setShowCustomerDialog(true);
    }
  }

  // Modified addToCart to handle Unit Selection (Pack vs Loose) and Modifiers
  async function addToCart(product: Product) {
    // 1. Check for Unit Selection (e.g. Cigarettes Pack vs Loose)
    // If product has pricePerPiece, it's a multi-unit item
    if (product.pricePerPiece && product.pricePerPiece > 0) {
      setSelectedProductForUnit(product);
      setShowUnitDialog(true);
      return;
    }

    // 2. Check for linked modifiers
    await checkModifiersAndAdd(product);
  }

  async function checkModifiersAndAdd(product: Product, explicitUnit?: 'pack' | 'piece') {
    try {
      const { getProductModifiers } = await import('../lib/api');
      const modifiers = await getProductModifiers(product.id);

      if (modifiers && modifiers.length > 0) {
        const flatModifiers: any[] = [];
        modifiers.forEach(g => {
          g.options?.forEach(opt => {
            flatModifiers.push({ ...opt, isRequired: g.minSelect > 0, groupName: g.name });
          });
        });

        setSelectedProductForModifiers({ ...product, modifiers: flatModifiers });
        // Store explicit unit if it was passed (to pass it to addItemToCartState later)
        // We might need a temp state for this or pass it through dialog
        // For now, if modifiers exist, we use the default or just pass it in? 
        // Let's assume most modular items don't have Pack/Loose yet, but if they do:
        (product as any)._tempUnit = explicitUnit;

        setShowModifierDialog(true);
        return;
      }
    } catch (e) {
      console.error("Failed to check modifiers", e);
    }

    addItemToCartState(product, 1, [], '', explicitUnit);
  }

  function addItemToCartState(product: Product, quantity = 1, selectedModifiers: Modifier[] = [], notes = '', explicitUnit?: 'pack' | 'piece', explicitPrice?: number, explicitUnitName?: string, piecesPerPack?: number) {
    // Determine default sale unit
    let defaultUnit = explicitUnit || 'pack';
    let unitName = explicitUnitName || (defaultUnit === 'pack' ? 'Pack' : 'Piece');

    // Smart Default (only if no explicit unit provided)
    if (!explicitUnit) {
      const categoryName = categories.find(c => c.id === product.categoryId)?.name;
      if (categoryName?.toLowerCase().includes('cig') && product.pricePerPiece) {
        defaultUnit = 'piece';
        unitName = 'Piece';
      }
    }

    const cartItemId = `${product.id}-${unitName}-${JSON.stringify(selectedModifiers)}`;

    const existing = cart.find(item =>
      item.productId === product.id &&
      item.saleUnit === defaultUnit &&
      (item as any).unitName === unitName &&
      JSON.stringify(item.modifiers) === JSON.stringify(selectedModifiers)
    );

    if (existing) {
      setCart(cart.map(item =>
        item.id === existing.id
          ? { ...item, quantity: item.quantity + quantity }
          : item
      ));
    } else {
      let unitPrice = explicitPrice !== undefined ? explicitPrice : product.price;

      // Fallback calculation if no explicit price
      if (explicitPrice === undefined) {
        if (defaultUnit === 'piece' && product.pricePerPiece) {
          unitPrice = product.pricePerPiece;
        }
      }

      // Add modifier prices
      selectedModifiers.forEach(m => unitPrice += m.price);

      // NIGHT SURCHARGE LOGIC
      if (isNightTime && product.nightSurcharge) {
        unitPrice += product.nightSurcharge;
        notes = notes ? `${notes}, Night (+₹${product.nightSurcharge})` : `Night Surcharge (+₹${product.nightSurcharge})`;
      }

      setCart([...cart, {
        id: crypto.randomUUID(),
        productId: product.id,
        productName: unitName ? `${product.name} (${unitName})` : product.name,
        quantity,
        unitPrice,
        saleUnit: defaultUnit as 'pack' | 'piece',
        unitName, // Custom field for consolidated UI
        piecesPerPack: piecesPerPack || product.piecesPerPack, // Store for inventory logic
        modifiers: selectedModifiers,
        notes
      } as any]);
    }

    // Close dialog if open
    setShowModifierDialog(false);
    setSelectedProductForModifiers(null);
  }

  function toggleItemUnit(itemId: string) {
    setCart(prev => prev.map(item => {
      if (item.id !== itemId) return item;

      const product = products.find(p => p.id === item.productId);
      if (!product || !product.pricePerPiece) return item;

      const newUnit = item.saleUnit === 'pack' ? 'piece' : 'pack';
      const newUnitPrice = newUnit === 'piece' ? Number(product.pricePerPiece) : Number(product.price);

      // We might need to handle modifiers here too if they are present, 
      // but usually modifiers stay the same. 
      let finalPrice = newUnitPrice;
      item.modifiers?.forEach(m => finalPrice += m.price);

      return {
        ...item,
        saleUnit: newUnit,
        unitPrice: finalPrice
      };
    }));
  }

  function updateQuantity(itemId: string, quantity: number) {
    if (quantity <= 0) {
      removeFromCart(itemId);
      return;
    }
    setCart(cart.map(item =>
      item.id === itemId ? { ...item, quantity } : item
    ));
  }

  function removeFromCart(itemId: string) {
    setCart(cart.filter(item => item.id !== itemId));
  }

  function clearCart() {
    setCart([]);
    setSelectedCustomer(null);
    setDiscount(null);
  }

  function calculateTotals() {
    if (!cart || !Array.isArray(cart)) return { subtotal: 0, discountAmount: 0, tax: 0, total: 0 };

    const subtotal = cart.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0);
    let discountAmount = 0;
    if (discount) {
      discountAmount = discount.type === 'percentage'
        ? subtotal * (discount.value / 100)
        : discount.value;
    }
    const taxableAmount = subtotal - discountAmount;
    const tax = 0; // taxableAmount * 0.05; // TAX REMOVED AS REQUESTED
    const total = taxableAmount + tax;
    return { subtotal, discountAmount, tax, total };
  }

  async function handleSubmitOrder(paymentMethod?: string, cashReceived?: number, paymentId?: string) {
    if (cart.length === 0) {
      setError('Cart is empty');
      return;
    }

    try {
      setIsSubmitting(true);
      const userStr = localStorage.getItem('maa_user');
      const user = userStr ? JSON.parse(userStr) : null;

      if (!user?.outletId) {
        setError('Session invalid. Please logout and login again.');
        return;
      }

      const { subtotal: calcSubtotal, discountAmount: calcDiscount, tax: calcTax, total: calcTotal } = calculateTotals();

      const orderRequest: CreateOrderRequest = {
        outletId: user.outletId,
        staffId: user.id,
        orderType,
        // Ensure empty strings are converted to undefined for Zod validation
        tableId: selectedTable?.id || undefined,
        customerId: selectedCustomer?.id || undefined,
        items: cart.map(item => ({
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          saleUnit: item.saleUnit, // Ensure saleUnit is passed
          modifiers: item.modifiers?.length ? item.modifiers.map(m => ({
            id: m.id,
            name: m.name,
            price: m.price,
            type: m.type,
            stockItemId: m.stockItemId,
            variantId: m.variantId
          })) : undefined,
          notes: item.notes || undefined,
        })),
        discountAmount: calcDiscount,
        discountType: discount?.type,
        subtotal: calcSubtotal,
        tax: calcTax,
        total: calcTotal,
        // Add payment info if available (we might need to update backend schema to support these fields if not present, but for now we send them)
        // Note: The pure backend schema might not accept these yet, so we'll just log them or attach to notes if needed.
        // For V1 compatibility, we can append payment info to notes if schema prevents it, OR just assume backend ignores extra fields.
        notes: paymentMethod ? `[Payment: ${paymentMethod.toUpperCase()} - ${paymentId || 'N/A'}]` : undefined,
      };

      const response = await createOrder(orderRequest);

      if (response.success) {
        const orderData = {
          ...response,
          items: orderRequest.items,
          orderNumber: (response as any).orderNumber || '...',
          total: total,
          subtotal: subtotal,
          tax: tax,
          discount: discountAmount
        };

        setCart([]);
        setSelectedTable(null);
        setSelectedCustomer(null);
        setDiscount(null);
        setLastOrder(orderData);
        loadData();
      } else {
        throw new Error('Order creation reported failure');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to submit order');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  }

  const { subtotal, discountAmount, tax, total } = calculateTotals();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-950">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
          <p className="text-slate-400 font-medium">Loading POS...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-slate-950 relative overflow-hidden">
      {/* Background Gradient Orbs */}
      <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-[100px] -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-emerald-600/10 rounded-full blur-[100px] translate-x-1/2 translate-y-1/2 pointer-events-none" />

      {/* Header - Floating Glass Bar */}
      <header className="mx-2 mt-2 mb-2 md:mx-4 md:mt-4 bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl h-14 md:h-16 flex items-center justify-between px-3 md:px-6 shrink-0 shadow-2xl relative z-20 gap-4 overflow-x-auto scrollbar-hide">
        <div className="flex items-center gap-3 md:gap-6 shrink-0">
          <h1 className="text-lg md:text-xl font-bold text-white flex items-center gap-2 font-display shrink-0">
            <span className="p-1.5 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg text-lg shadow-lg shadow-indigo-500/20">🏪</span>
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400 hidden sm:inline">MAA POS</span>
          </h1>

          <div className="flex bg-slate-900/50 p-1 rounded-xl border border-white/5 shrink-0">
            <button
              onClick={() => setOrderType('dine_in')}
              className={`px-3 md:px-4 py-1.5 rounded-lg text-xs md:text-sm font-medium transition-all duration-300 ${orderType === 'dine_in' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/25' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
            >
              Dine In
            </button>
            <button
              onClick={() => setOrderType('takeaway')}
              className={`px-3 md:px-4 py-1.5 rounded-lg text-xs md:text-sm font-medium transition-all duration-300 ${orderType === 'takeaway' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/25' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
            >
              Takeaway
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 md:gap-6 shrink-0">
          <NightPricingBadge />

          <div className="flex items-center gap-2 md:gap-4">
            {orderType === 'dine_in' && (
              <div className="relative group">
                <select
                  value={selectedTable?.id || ''}
                  onChange={(e) => setSelectedTable(tables.find(t => t.id === e.target.value) || null)}
                  className="appearance-none bg-slate-900/50 border border-white/10 rounded-xl px-3 md:px-4 py-1.5 md:py-2 pl-8 md:pl-10 text-white text-xs md:text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all hover:bg-slate-900/80 cursor-pointer w-28 md:w-auto"
                >
                  <option value="">Table</option>
                  {tables.filter(t => t.status === 'free').map(table => (
                    <option key={table.id} value={table.id}>Table {table.number}</option>
                  ))}
                </select>
                <span className="absolute left-2 md:left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-xs md:text-base">🪑</span>
              </div>
            )}

            <div className="flex items-center bg-slate-900/50 border border-white/10 rounded-xl overflow-hidden hover:border-indigo-500 transition-colors group">
              <button
                onClick={() => setShowCustomerDialog(true)}
                className="flex items-center gap-2 px-3 md:px-4 py-1.5 md:py-2 text-white hover:bg-white/5 transition-colors text-xs md:text-sm"
              >
                <span className="group-hover:scale-110 transition-transform">👤</span>
                {selectedCustomer ? (
                  <span className="text-indigo-300 font-bold max-w-[80px] truncate">{selectedCustomer.name}</span>
                ) : (
                  <span className="text-slate-300 group-hover:text-white hidden sm:inline">Add Customer</span>
                )}
              </button>
              {selectedCustomer && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedCustomer(null);
                  }}
                  className="px-2 py-1.5 md:py-2 hover:bg-red-500/20 text-slate-400 hover:text-red-400 border-l border-white/10 transition-colors"
                  title="Remove Customer"
                >
                  ✕
                </button>
              )}
            </div>

            <button
              onClick={handleLogout}
              className="h-8 w-8 md:h-10 md:w-10 flex items-center justify-center bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl hover:bg-red-600 hover:text-white hover:shadow-lg hover:shadow-red-600/30 transition-all duration-300"
              title="Logout"
            >
              🚪
            </button>
          </div>
        </div>

        {error && (
          <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 p-3 bg-red-500/10 border border-red-500/20 backdrop-blur-md rounded-xl text-red-200 text-sm flex items-center gap-2 shadow-xl animate-in fade-in slide-in-from-top-2">
            <span>🚫</span>
            {error}
            <button onClick={() => setError(null)} className="ml-2 hover:bg-red-500/20 rounded p-0.5 transition-colors">✕</button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden px-0 pb-0 md:px-4 md:pb-4 gap-0 md:gap-4">
        {/* Menu Grid - Left Side */}
        <div className="flex-1 rounded-none md:rounded-2xl bg-slate-950 md:bg-white/5 md:backdrop-blur-md border-0 md:border border-white/10 overflow-hidden relative group">
          {/* Inner shadow for depth */}
          <div className="absolute inset-0 pointer-events-none shadow-[inset_0_0_40px_rgba(0,0,0,0.5)] z-10 rounded-2xl" />
          <div className="h-full overflow-hidden p-0 z-0">
            <MenuGrid
              products={products}
              categories={categories}
              onAddToCart={addToCart}
              getItemQuantity={(id) => cart.filter(i => i.productId === id).reduce((acc, item) => acc + item.quantity, 0)}
            />
          </div>
        </div>

        {/* Cart - Right Side (Desktop) */}
        <div className="hidden lg:flex w-[400px] flex-col rounded-2xl overflow-hidden bg-slate-900/40 backdrop-blur-xl border border-white/10 shadow-2xl">
          <Cart
            items={cart}
            onUpdateQuantity={updateQuantity}
            onRemove={removeFromCart}
            onToggleUnit={toggleItemUnit}
            subtotal={subtotal}
            discountAmount={discountAmount}
            tax={tax}
            total={total}
          />

          <OrderActions
            onDiscount={() => setShowDiscountDialog(true)}
            onHoldOrder={() => alert('Hold Order - Coming Soon')}
            onViewHeldOrders={() => router.push('/pos/held-orders')}
            onClearCart={clearCart}
            onPay={() => checkCustomerAndProceed(() => setShowPaymentDialog(true))}
            onSubmitOrder={() => checkCustomerAndProceed(() => handleSubmitOrder())}
            isSubmitting={isSubmitting}
            cartEmpty={cart.length === 0}
            total={total}
          />
        </div>
      </div>

      {/* Mobile Cart Toggle Button */}
      {cart.length > 0 && (
        <div className="lg:hidden fixed bottom-4 left-4 right-4 z-40">
          <button
            onClick={() => setShowMobileCart(true)}
            className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white p-4 rounded-2xl shadow-xl shadow-indigo-600/30 flex items-center justify-between font-bold backdrop-blur-md border border-white/10"
          >
            <div className="flex items-center gap-2">
              <span className="bg-indigo-500 px-2 py-1 rounded text-sm">{cart.reduce((a, b) => a + b.quantity, 0)} items</span>
              <span>View Cart</span>
            </div>
            <span>₹{total.toFixed(2)}</span>
          </button>
        </div>
      )}

      {/* Mobile Cart Overlay */}
      {showMobileCart && (
        <div className="lg:hidden fixed inset-0 z-50 bg-slate-950 flex flex-col animate-in slide-in-from-bottom duration-200">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900">
            <h2 className="text-lg font-bold text-white">Current Order</h2>
            <button onClick={() => setShowMobileCart(false)} className="p-2 text-slate-400 hover:text-white">
              ✕
            </button>
          </div>

          <div className="flex-1 overflow-auto">
            <Cart
              items={cart}
              onUpdateQuantity={updateQuantity}
              onRemove={removeFromCart}
              onToggleUnit={toggleItemUnit}
              subtotal={subtotal}
              discountAmount={discountAmount}
              tax={tax}
              total={total}
            />
          </div>

          <OrderActions
            onDiscount={() => setShowDiscountDialog(true)}
            onHoldOrder={() => alert('Hold Order - Coming Soon')}
            onViewHeldOrders={() => router.push('/pos/held-orders')}
            onClearCart={() => { clearCart(); setShowMobileCart(false); }}
            onPay={() => { setShowMobileCart(false); checkCustomerAndProceed(() => setShowPaymentDialog(true)); }}
            onSubmitOrder={() => { setShowMobileCart(false); checkCustomerAndProceed(() => handleSubmitOrder()); }}
            isSubmitting={isSubmitting}
            cartEmpty={cart.length === 0}
            total={total}
          />
        </div>
      )}

      {/* Dialogs */}
      {showCustomerDialog && (
        <CustomerSearchDialog
          onSelect={(customer) => {
            setSelectedCustomer(customer);
            setShowCustomerDialog(false);
            if (pendingAction) {
              pendingAction();
              setPendingAction(null);
            }
          }}
          onSkip={() => {
            setShowCustomerDialog(false);
            if (pendingAction) {
              pendingAction();
              setPendingAction(null);
            }
          }}
          onClose={() => {
            setShowCustomerDialog(false);
            setPendingAction(null); // Cancel pending action if closed without skip/select
          }}
        />
      )}

      {showDiscountDialog && (
        <DiscountDialog
          onApply={(type, value) => {
            setDiscount({ type, value });
            setShowDiscountDialog(false);
          }}
          onClose={() => setShowDiscountDialog(false)}
          currentDiscount={discount}
        />
      )}

      {showPaymentDialog && (
        <PaymentDialog
          total={total}
          onConfirm={(method, cash, id) => {
            setShowPaymentDialog(false);
            handleSubmitOrder(method, cash, id);
          }}
          onClose={() => setShowPaymentDialog(false)}
        />
      )}

      {showModifierDialog && selectedProductForModifiers && (
        <ModifierDialog
          product={selectedProductForModifiers}
          onConfirm={(product, quantity, modifiers, notes) => {
            addItemToCartState(product, quantity, modifiers, notes, (product as any)._tempUnit);
          }}
          onClose={() => {
            setShowModifierDialog(false);
            setSelectedProductForModifiers(null);
          }}
        />
      )}

      {showUnitDialog && selectedProductForUnit && (
        <UnitSelectionDialog
          product={selectedProductForUnit}
          onSelect={(opt) => {
            setShowUnitDialog(false);
            const product = selectedProductForUnit;
            setSelectedProductForUnit(null);
            // Directly add to cart with chosen price and name
            // (If modifiers are needed for cigarettes in future, we'd call checkModifiers here)
            addItemToCartState(product, 1, [], '', opt.unit, opt.price, opt.name, opt.pieces);
          }}
          onClose={() => {
            setShowUnitDialog(false);
            setSelectedProductForUnit(null);
          }}
        />
      )}

      {lastOrder && (
        <ReceiptDialog
          order={lastOrder}
          onClose={() => setLastOrder(null)}
        />
      )}
    </div>
  );
}
