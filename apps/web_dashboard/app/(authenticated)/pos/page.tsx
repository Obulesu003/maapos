'use client';

import { useState, useEffect, useRef } from 'react';
import { getProducts, getTables, createOrder, getCategories, getNextOrderNumber, Product, Table, Customer, OrderItem, CreateOrderRequest, Modifier, Category } from '../../lib/api';
import { supabase } from '../../lib/supabaseClient';
import { useCartStore } from '../../lib/stores';
import MenuGrid from './components/MenuGrid';
import Cart from './components/Cart';
import OrderActions from './components/OrderActions';
import POSHeader from './components/POSHeader';
import { ErrorBoundary } from './components/ErrorBoundary';
import CustomerSearchDialog from './components/dialogs/CustomerSearchDialog';
import DiscountDialog from './components/dialogs/DiscountDialog';
import ModifierDialog from './components/dialogs/ModifierDialog';
import ReceiptDialog from './components/dialogs/ReceiptDialog';
import PaymentDialog from './components/dialogs/PaymentDialog';
import UnitSelectionDialog from './components/dialogs/UnitSelectionDialog';
import UdharPaymentDialog from './components/dialogs/UdharPaymentDialog';

export interface CartItem extends OrderItem {
  id: string;
  categoryName?: string;
}

import { useRouter } from 'next/navigation';
import { ShoppingBag } from 'lucide-react';
import { useToast } from '../../lib/toast-context';

export default function POSPage() {
  const router = useRouter();
  const { showToast } = useToast();

  // Server data
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tables, setTables] = useState<Table[]>([]);

  // Cart store (Zustand)
  const cart = useCartStore((s) => s.items);
  const orderType = useCartStore((s) => s.orderType);
  const selectedTable = useCartStore((s) => s.selectedTable);
  const selectedCustomer = useCartStore((s) => s.selectedCustomer);
  const discount = useCartStore((s) => s.discount);
  const isNightTime = useCartStore((s) => s.isNightTime);
  const addItem = useCartStore((s) => s.addItem);
  const removeItem = useCartStore((s) => s.removeItem);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const updateItemUnit = useCartStore((s) => s.updateItemUnit);
  const setOrderType = useCartStore((s) => s.setOrderType);
  const setTable = useCartStore((s) => s.setTable);
  const setCustomer = useCartStore((s) => s.setCustomer);
  const setDiscount = useCartStore((s) => s.setDiscount);
  const setNightTime = useCartStore((s) => s.setNightTime);
  const clearCart = useCartStore((s) => s.clear);
  const getProductQuantity = useCartStore((s) => s.getProductQuantity);

  // UI state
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
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const [showUdharDialog, setShowUdharDialog] = useState(false);
  const [udharCustomers, setUdharCustomers] = useState<any[]>([]);
  const [udharSelectedCustomer, setUdharSelectedCustomer] = useState<any>(null);
  const [udharLoading, setUdharLoading] = useState(false);

  // Night hours — default from env vars, updated from DB after settings fetch
  const nightStartRef = useRef(parseInt(process.env.NEXT_PUBLIC_NIGHT_START_HOUR || '22', 10));
  const nightEndRef = useRef(parseInt(process.env.NEXT_PUBLIC_NIGHT_END_HOUR || '6', 10));

  // Rehydrate Zustand stores on mount
  useEffect(() => {
    useCartStore.persist.rehydrate();
  }, []);

  useEffect(() => {
    // Fetch night hours from DB settings (non-blocking)
    fetch('/api/settings/payment')
      .then(r => r.json())
      .then(ps => {
        if (typeof ps.night_start_hour === 'number') nightStartRef.current = ps.night_start_hour;
        if (typeof ps.night_end_hour === 'number') nightEndRef.current = ps.night_end_hour;
        checkNight();
      })
      .catch(() => {});

    loadData();

    const checkNight = () => {
      const h = new Date().getHours();
      const NIGHT_START = nightStartRef.current;
      const NIGHT_END = nightEndRef.current;
      const isNight = NIGHT_START < NIGHT_END
        ? h >= NIGHT_START && h < NIGHT_END
        : h >= NIGHT_START || h < NIGHT_END;
      setNightTime(isNight);
    };
    checkNight();
    const nightInterval = setInterval(checkNight, 60_000);

    const channel = supabase
      .channel('pos-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, () => loadData())
      .subscribe();

    // Listen for KDS status updates (kitchen → POS notifications)
    const kdsChannel = supabase
      .channel('kds-to-pos')
      .on('broadcast', { event: 'kds_update' }, ({ payload }) => {
        if (!payload) return;
        const { orderNumber, tableNumber, productName, quantity, status } = payload;
        const orderLabel = orderNumber ? `#${orderNumber}` : '';
        const tableLabel = tableNumber ? ` (Table ${tableNumber})` : '';
        const itemLabel = productName ? `${quantity}x ${productName}` : '';

        if (status === 'preparing') {
          showToast('info', `Kitchen started ${orderLabel}${tableLabel}${itemLabel ? ` — ${itemLabel}` : ''}`, 5000);
        } else if (status === 'ready') {
          showToast('success', `Order ${orderLabel}${tableLabel} ready for pickup${itemLabel ? ` — ${itemLabel}` : ''}`, 8000);
        } else if (status === 'served' || status === 'bumped') {
          showToast('success', `Order ${orderLabel}${tableLabel} served`, 4000);
        }
      })
      .subscribe();

    return () => {
      clearInterval(nightInterval);
      supabase.removeChannel(channel);
      supabase.removeChannel(kdsChannel);
    };
  }, []);

  async function loadData(silent = false) {
    try {
      if (!silent) setIsLoading(true);
      const [productsData, tablesData, categoriesData] = await Promise.all([
        getProducts(), getTables(), getCategories()
      ]);
      setProducts(productsData);
      setTables(tablesData);
      setCategories(categoriesData);
    } catch (err) {
      setError('Failed to load data: ' + (err as any).message);
    } finally {
      if (!silent) setIsLoading(false);
    }
  }

  function handleLogout() {
    if (confirm('Are you sure you want to logout?')) {
      localStorage.removeItem('maa_token');
      localStorage.removeItem('maa_user');
      window.location.href = '/login';
    }
  }

  function checkCustomerAndProceed(action: () => void) {
    if (selectedCustomer) {
      action();
    } else {
      setPendingAction(() => action);
      setShowCustomerDialog(true);
    }
  }

  async function addToCart(product: Product) {
    if ((product.pricePerPiece && product.pricePerPiece > 0) || (product.packVariations && product.packVariations.length > 0)) {
      setSelectedProductForUnit(product);
      setShowUnitDialog(true);
      return;
    }
    await checkModifiersAndAdd(product);
  }

  async function checkModifiersAndAdd(product: Product, explicitUnit?: 'pack' | 'piece') {
    try {
      const { getProductModifiers } = await import('../../lib/api');
      const modifiers = await getProductModifiers(product.id);

      if (modifiers && modifiers.length > 0) {
        const flatModifiers: any[] = [];
        modifiers.forEach(g => {
          g.options?.forEach(opt => {
            flatModifiers.push({ ...opt, isRequired: g.minSelect > 0, groupName: g.name });
          });
        });
        setSelectedProductForModifiers({ ...product, modifiers: flatModifiers });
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
    let defaultUnit = explicitUnit || 'pack';
    let unitName = explicitUnitName || (defaultUnit === 'pack' ? 'Pack' : 'Piece');

    if (!explicitUnit) {
      const categoryName = categories.find(c => c.id === product.categoryId)?.name;
      if (categoryName?.toLowerCase().includes('cig') && product.pricePerPiece) {
        defaultUnit = 'piece';
        unitName = 'Piece';
      }
    }

    let unitPrice = explicitPrice !== undefined ? explicitPrice : product.price;
    if (explicitPrice === undefined && defaultUnit === 'piece' && product.pricePerPiece) {
      unitPrice = product.pricePerPiece;
    }
    selectedModifiers.forEach(m => unitPrice += m.price);

    // Enforce minimum order quantity
    const minQty = product.minOrderQty || 1;
    let effectiveQty = quantity;
    if (effectiveQty < minQty) {
      showToast('info', `Minimum order for ${product.name} is ${minQty} unit${minQty > 1 ? 's' : ''}`, 3000);
      effectiveQty = minQty;
    }
    // Enforce POS max quantity
    const maxQty = (product as any).posMaxQty ?? null;
    if (maxQty !== null && effectiveQty > maxQty) {
      showToast('warning', `Max quantity for ${product.name} is ${maxQty}`, 3000);
      effectiveQty = maxQty;
    }

    const categoryName = categories.find(c => c.id === product.categoryId)?.name;

    addItem({
      id: crypto.randomUUID(),
      productId: product.id,
      productName: unitName && unitName !== 'Pack' && unitName !== 'Piece' ? `${product.name} - ${unitName}` : (unitName ? `${product.name} (${unitName})` : product.name),
      quantity: effectiveQty,
      unitPrice,
      saleUnit: defaultUnit as 'pack' | 'piece',
      unitName,
      piecesPerPack: piecesPerPack || product.piecesPerPack,
      modifiers: selectedModifiers,
      notes,
      categoryId: product.categoryId,
      categoryName,
      nightSurcharge: product.nightSurcharge || 0,
    });

    setShowModifierDialog(false);
    setSelectedProductForModifiers(null);
  }

  function toggleItemUnit(itemId: string) {
    const item = cart.find(i => i.id === itemId);
    if (!item) return;
    const product = products.find(p => p.id === item.productId);
    if (!product || !product.pricePerPiece) return;

    const newUnit = item.saleUnit === 'pack' ? 'piece' : 'pack';
    let newUnitPrice = newUnit === 'piece' ? Number(product.pricePerPiece) : Number(product.price);
    item.modifiers?.forEach(m => newUnitPrice += m.price);

    updateItemUnit(itemId, newUnit, newUnitPrice);
  }

  function handleUpdateQuantity(itemId: string, quantity: number) {
    if (quantity <= 0) {
      removeItem(itemId);
      return;
    }
    updateQuantity(itemId, quantity);
  }

  function handleClearCart() {
    clearCart();
  }

  async function handleCollectUdhar() {
    setUdharLoading(true);
    setShowUdharDialog(true);
    try {
      const token = localStorage.getItem('maa_token');
      const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/khata?action=overdue&days=0`,
        { headers: { Authorization: `Bearer ${token}`, apikey: anonKey } }
      );
      const json = await res.json();
      // Map API field 'outstanding' to 'outstanding_balance' expected by UI
      const mapped = (json.data || []).map((c: any) => ({
        ...c,
        outstanding_balance: c.outstanding_balance ?? c.outstanding ?? 0,
      }));
      setUdharCustomers(mapped);
    } catch (err) {
      console.error('[POS] Failed to fetch udhar customers:', err);
      showToast('error', 'Failed to load udhar customers');
    } finally {
      setUdharLoading(false);
    }
  }

  function calculateTotals() {
    if (!cart || !Array.isArray(cart)) return { subtotal: 0, nightSurge: 0, discountAmount: 0, tax: 0, total: 0 };

    const subtotal = cart.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0);

    let nightSurge = 0;
    if (isNightTime) {
      nightSurge = cart.reduce((sum, item) => {
        // Use flat Rs surcharge per piece (night_surcharge_rs set in inventory)
        const rsPerPiece = (item as any).nightSurcharge || 0;
        if (rsPerPiece > 0) return sum + rsPerPiece * item.quantity;
        // Fallback: category % surcharge
        const cat = categories.find((c: any) => c.id === (item as any).categoryId);
        const pct = cat?.nightSurchargePct || 0;
        return pct > 0 ? sum + (item.unitPrice * item.quantity * pct / 100) : sum;
      }, 0);
    }

    let discountAmount = 0;
    if (discount) {
      const totalBeforeDiscount = subtotal + nightSurge;
      discountAmount = discount.type === 'percentage'
        ? totalBeforeDiscount * (discount.value / 100)
        : discount.value;
    }

    // GST 5% is INCLUDED in menu prices — extract it from the subtotal (pre-discount).
    // Discount reduces what the customer pays, not the tax base.
    // Formula: tax = subtotal * 5/105 (reverse-calculate inclusive GST on goods sold)
    const tax = Math.round((subtotal * 5 / 105) * 100) / 100;
    const total = subtotal + nightSurge - discountAmount;
    return { subtotal, nightSurge, discountAmount, tax, total };
  }

  async function handleSubmitOrder(paymentMethod?: string, cashReceived?: number, paymentId?: string) {
    if (cart.length === 0) { setError('Cart is empty'); return; }

    try {
      setIsSubmitting(true);
      const userStr = localStorage.getItem('maa_user');
      const user = userStr ? JSON.parse(userStr) : null;

      if (!user?.outletId) { setError('Session invalid. Please logout and login again.'); return; }

      const { subtotal: calcSubtotal, nightSurge: calcNightSurge, discountAmount: calcDiscount, tax: calcTax, total: calcTotal } = calculateTotals();

      const orderRequest: CreateOrderRequest = {
        outletId: user.outletId,
        staffId: user.id,
        orderType,
        tableId: selectedTable?.id || undefined,
        customerId: selectedCustomer?.id || undefined,
        items: cart.map(item => ({
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          saleUnit: item.saleUnit,
          piecesPerPack: (item as any).piecesPerPack,
          modifiers: item.modifiers?.length ? item.modifiers.map(m => ({
            id: m.id, name: m.name, price: m.price, type: m.type, stockItemId: m.stockItemId, variantId: m.variantId
          })) : undefined,
          notes: item.notes || undefined,
        })),
        discountAmount: calcDiscount,
        discountType: discount?.type,
        subtotal: calcSubtotal,
        tax: calcTax,
        total: calcTotal,
        paymentMethod: paymentMethod || 'cash',
        paymentStatus: paymentMethod === 'borrow' ? 'credit' : (paymentMethod ? 'completed' : 'pending'),
        notes: paymentMethod === 'borrow'
          ? `[Payment: CREDIT/UDHAR - Customer: ${selectedCustomer?.name || 'N/A'}]`
          : (paymentMethod ? `[Payment: ${paymentMethod.toUpperCase()} - ${paymentId || 'N/A'}]` : undefined),
      };

      // Get formatted order number from RPC before creating order
      let formattedOrderNumber: string | undefined;
      try {
        formattedOrderNumber = await getNextOrderNumber(user.outletId);
      } catch (e) {
        console.error('[POS] Failed to get formatted order number:', e);
        // Don't block order creation — fallback handled below
      }

      const response = await createOrder(orderRequest);

      if (response.success) {
        // If a formatted order number was generated, update the order row
        if (formattedOrderNumber && (response as any).orderId) {
          supabase.from('orders')
            .update({ order_number: formattedOrderNumber })
            .eq('id', (response as any).orderId)
            .then(({ error }) => {
              if (error) console.warn('[POS] Failed to save formatted order number:', error.message);
            });
        }

        // If borrow payment, record the credit entry in khata
        let outstandingBalance: number | undefined;
        if (paymentMethod === 'borrow' && selectedCustomer?.id) {
          try {
            const token = localStorage.getItem('maa_token');
            if (token) {
              const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
              const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
              const khataRes = await fetch(`${supabaseUrl}/functions/v1/khata`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${token}`,
                  apikey: anonKey,
                },
                body: JSON.stringify({
                  action: 'borrow',
                  customer_id: selectedCustomer.id,
                  order_id: (response as any).orderId || (response as any).id,
                  amount: calcTotal,
                }),
              });
              if (khataRes.ok) {
                const khataData = await khataRes.json();
                outstandingBalance = khataData.data?.balance_after ?? khataData.outstanding_balance;
              }
            }
          } catch (err) {
            console.error('[POS] Failed to record borrow in khata:', err);
          }
        }

        const orderData = {
          ...response,
          items: orderRequest.items,
          orderNumber: formattedOrderNumber || (response as any).orderNumber || '...',
          total: calcTotal,
          subtotal: calcSubtotal,
          tax: calcTax,
          discount: calcDiscount,
          nightSurge: calcNightSurge,
          orderType: orderRequest.orderType,
          tableId: orderRequest.tableId,
          paymentMethod: paymentMethod || 'cash',
          outstandingBalance,
        };

        clearCart();
        setLastOrder(orderData);
        loadData(true);
      } else {
        throw new Error('Order creation reported failure');
      }
    } catch (err: any) {
      const msg = err.message || 'Failed to submit order';
      console.error('[POS] Order submission failed:', err);
      setError(msg);
      showToast('error', `Order failed: ${msg}`, 8000);
    } finally {
      setIsSubmitting(false);
    }
  }

  const { subtotal, nightSurge, discountAmount, tax, total } = calculateTotals();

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
    <div className="flex flex-col h-[100dvh] w-full bg-slate-950 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-[100px] -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-emerald-600/10 rounded-full blur-[100px] translate-x-1/2 translate-y-1/2 pointer-events-none" />

      <POSHeader
        tables={tables}
        orderType={orderType}
        selectedTable={selectedTable}
        selectedCustomer={selectedCustomer}
        error={error}
        onSetOrderType={setOrderType}
        onSetSelectedTable={setTable}
        onSetShowCustomerDialog={setShowCustomerDialog}
        onClearCustomer={() => setCustomer(null)}
        onSetError={setError}
        onLogout={handleLogout}
      />

      <div className="flex flex-1 overflow-hidden px-2 pb-2 md:px-3 md:pb-3 gap-2 md:gap-3 min-h-0">
        <div className="flex-1 min-w-0 h-full rounded-none md:rounded-xl bg-slate-950 md:bg-white/5 md:backdrop-blur-md border-0 md:border border-white/5 overflow-hidden relative group">
          <div className="h-full overflow-hidden p-0 z-0 relative">
            <ErrorBoundary sectionName="Menu">
              <MenuGrid
                products={products}
                categories={categories}
                onAddToCart={addToCart}
                getItemQuantity={(id) => getProductQuantity(id)}
              />
            </ErrorBoundary>
          </div>
        </div>

        <div className="hidden md:flex w-[280px] lg:w-[320px] flex-col h-full rounded-xl overflow-hidden bg-slate-900 border border-white/10 shadow-2xl shadow-black/50 shrink-0 ring-1 ring-white/5">
          <ErrorBoundary sectionName="Cart">
            <Cart
              items={cart}
              onUpdateQuantity={handleUpdateQuantity}
              onRemove={removeItem}
              onToggleUnit={toggleItemUnit}
              subtotal={subtotal}
              nightSurge={nightSurge}
              discountAmount={discountAmount}
              tax={tax}
              total={total}
            />
          </ErrorBoundary>

          <ErrorBoundary sectionName="Order Actions">
            <OrderActions
              onDiscount={() => setShowDiscountDialog(true)}
              onHoldOrder={() => alert('Hold Order - Coming Soon')}
              onViewHeldOrders={() => router.push('/pos/held-orders')}
              onClearCart={handleClearCart}
              onPay={() => checkCustomerAndProceed(() => setShowPaymentDialog(true))}
              onSubmitOrder={() => checkCustomerAndProceed(() => handleSubmitOrder())}
              onCollectUdhar={handleCollectUdhar}
              isSubmitting={isSubmitting}
              cartEmpty={cart.length === 0}
              total={total}
            />
          </ErrorBoundary>
        </div>
      </div>

      {cart.length > 0 && (
        <div className="md:hidden fixed bottom-4 left-4 right-4 z-40 safe-bottom">
          <button
            onClick={() => setShowMobileCart(true)}
            className="w-full bg-indigo-600 text-white p-4 rounded-2xl shadow-xl shadow-indigo-600/30 flex items-center justify-between font-bold backdrop-blur-md border border-white/10 active:scale-95 transition-transform"
          >
            <div className="flex items-center gap-3">
              <div className="bg-white/20 p-2 rounded-lg">
                <ShoppingBag className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col items-start leading-none gap-1">
                <span className="text-sm font-medium opacity-90">{cart.reduce((a, b) => a + b.quantity, 0)} items</span>
                <span className="text-xs opacity-75">View Bill</span>
              </div>
            </div>
            <span className="text-xl font-display">₹{total.toFixed(2)}</span>
          </button>
        </div>
      )}

      {showMobileCart && (
        <div className="md:hidden fixed inset-0 z-50 bg-slate-950 flex flex-col animate-in slide-in-from-bottom duration-200 safe-top safe-bottom">
          <div className="flex-1 overflow-hidden flex flex-col">
            <Cart
              items={cart}
              onUpdateQuantity={handleUpdateQuantity}
              onRemove={removeItem}
              onToggleUnit={toggleItemUnit}
              subtotal={subtotal}
              nightSurge={nightSurge}
              discountAmount={discountAmount}
              tax={tax}
              total={total}
              onClose={() => setShowMobileCart(false)}
            />
          </div>
          <OrderActions
            onDiscount={() => setShowDiscountDialog(true)}
            onHoldOrder={() => alert('Hold Order - Coming Soon')}
            onViewHeldOrders={() => router.push('/pos/held-orders')}
            onClearCart={() => { handleClearCart(); setShowMobileCart(false); }}
            onPay={() => { setShowMobileCart(false); checkCustomerAndProceed(() => setShowPaymentDialog(true)); }}
            onSubmitOrder={() => { setShowMobileCart(false); checkCustomerAndProceed(() => handleSubmitOrder()); }}
            isSubmitting={isSubmitting}
            cartEmpty={cart.length === 0}
            total={total}
          />
        </div>
      )}

      {showCustomerDialog && (
        <CustomerSearchDialog
          onSelect={(customer) => { setCustomer(customer); setShowCustomerDialog(false); if (pendingAction) { pendingAction(); setPendingAction(null); } }}
          onSkip={() => { setShowCustomerDialog(false); if (pendingAction) { pendingAction(); setPendingAction(null); } }}
          onClose={() => { setShowCustomerDialog(false); setPendingAction(null); }}
        />
      )}

      {showDiscountDialog && (
        <DiscountDialog
          onApply={(type, value) => { setDiscount({ type, value }); setShowDiscountDialog(false); }}
          onClose={() => setShowDiscountDialog(false)}
          currentDiscount={discount}
        />
      )}

      {showPaymentDialog && (
        <PaymentDialog
          total={total}
          selectedCustomer={selectedCustomer}
          onConfirm={(method, cash, id) => { setShowPaymentDialog(false); handleSubmitOrder(method, cash, id); }}
          onClose={() => setShowPaymentDialog(false)}
        />
      )}

      {showModifierDialog && selectedProductForModifiers && (
        <ModifierDialog
          product={selectedProductForModifiers}
          onConfirm={(product, quantity, modifiers, notes) => { addItemToCartState(product, quantity, modifiers, notes, (product as any)._tempUnit || (product as any)._variantUnit, (product as any)._variantPrice, (product as any)._variantName, (product as any)._variantPieces); }}
          onClose={() => { setShowModifierDialog(false); setSelectedProductForModifiers(null); }}
        />
      )}

      {showUnitDialog && selectedProductForUnit && (
        <UnitSelectionDialog
          product={selectedProductForUnit}
          onSelect={async (opt) => {
            setShowUnitDialog(false);
            const product = selectedProductForUnit;
            setSelectedProductForUnit(null);
            // Store variant info on product so modifier flow can use it
            const productWithVariant = { ...product, _variantUnit: opt.unit, _variantPrice: opt.price, _variantName: opt.name, _variantPieces: opt.pieces } as any;
            try {
              const { getProductModifiers } = await import('../../lib/api');
              const modifiers = await getProductModifiers(product.id);
              if (modifiers && modifiers.length > 0) {
                const flatModifiers: any[] = [];
                modifiers.forEach((g: any) => {
                  g.options?.forEach((o: any) => {
                    flatModifiers.push({ ...o, isRequired: g.minSelect > 0, groupName: g.name });
                  });
                });
                setSelectedProductForModifiers({ ...productWithVariant, modifiers: flatModifiers });
                (productWithVariant as any)._tempUnit = opt.unit;
                setShowModifierDialog(true);
                return;
              }
            } catch (e) {
              console.error("Failed to check modifiers after variant", e);
            }
            addItemToCartState(product, 1, [], '', opt.unit, opt.price, opt.name, opt.pieces);
          }}
          onClose={() => { setShowUnitDialog(false); setSelectedProductForUnit(null); }}
        />
      )}

      {lastOrder && <ReceiptDialog order={lastOrder} onClose={() => setLastOrder(null)} />}

      {/* Udhar Customer Picker */}
      {showUdharDialog && !udharSelectedCustomer && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-white/10 shadow-2xl max-h-[80vh] flex flex-col">
            <div className="p-4 border-b border-white/10">
              <h2 className="text-lg font-bold text-white">Collect Udhar Payment</h2>
              <p className="text-slate-400 text-sm mt-1">Select a customer with outstanding balance</p>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              {udharLoading ? (
                <p className="text-slate-500 text-center py-8">Loading...</p>
              ) : udharCustomers.length === 0 ? (
                <p className="text-slate-500 text-center py-8">No customers with outstanding balance</p>
              ) : (
                udharCustomers.map((c: any) => (
                  <button
                    key={c.customer_id}
                    onClick={() => setUdharSelectedCustomer(c)}
                    className="w-full text-left p-3 rounded-lg hover:bg-white/10 transition-colors flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-white font-medium">{c.customer_name}</p>
                      {c.phone && <p className="text-slate-500 text-xs">{c.phone}</p>}
                    </div>
                    <p className="text-red-400 font-bold shrink-0">₹{Number(c.outstanding_balance).toLocaleString('en-IN')}</p>
                  </button>
                ))
              )}
            </div>
            <div className="p-4 border-t border-white/10">
              <button
                onClick={() => { setShowUdharDialog(false); setUdharCustomers([]); }}
                className="w-full py-2.5 bg-slate-800 rounded-lg text-white font-medium hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Udhar Record Payment Dialog */}
      {udharSelectedCustomer && (
        <UdharPaymentDialog
          customerId={udharSelectedCustomer.customer_id}
          customerName={udharSelectedCustomer.customer_name}
          outstanding={udharSelectedCustomer.outstanding_balance}
          onClose={() => { setUdharSelectedCustomer(null); setShowUdharDialog(false); setUdharCustomers([]); }}
          onSuccess={() => {
            showToast('success', `Payment recorded for ${udharSelectedCustomer.customer_name}`);
            setUdharSelectedCustomer(null);
            setShowUdharDialog(false);
            setUdharCustomers([]);
          }}
        />
      )}
    </div>
  );
}
