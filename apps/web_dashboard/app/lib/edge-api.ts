/**
 * Edge Function API Client for MAA POS Enterprise
 *
 * Routes all requests through Supabase Edge Functions instead of direct
 * Supabase client calls. This is the intended replacement for api.ts.
 *
 * All Edge Functions return: { success: true, data: T } or { success: false, message: string }
 */

// Re-export types from legacy api.ts so consumers can import from either module
export type {
  User,
  Product,
  Category,
  ModifierGroup,
  ModifierOption,
  Table,
  TableStatus,
  Order,
  OrderItem,
  CreateOrderRequest,
  CreateOrderResponse,
  KdsOrder,
  KdsOrderItem,
  Staff,
  Shift,
  Customer,
  StockItem,
  StockVariant,
  StockCategory,
  CreateStockItemRequest,
  CreateStockCategoryRequest,
  RecipeItem,
  Ingredient,
  WastageLog,
  GuestProfile,
  Discount,
  AnalyticsData,
  StaffPerformance,
  BIAnalyticsData,
  StockHistoryEntry,
  StockHistoryFilters,
  InventoryReport,
  InventoryTransaction,
} from './api';

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

const EDGE_BASE =
  (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_SUPABASE_URL
    ? process.env.NEXT_PUBLIC_SUPABASE_URL
    : '') + '/functions/v1';

/**
 * Retrieve the current auth token.
 * In production this reads from the Supabase session; for now we fall back
 * to localStorage where the legacy login flow stores a session token.
 */
function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    // Prefer Supabase Auth session token stored after edge login
    const raw = localStorage.getItem('sb-access-token');
    if (raw) return raw;
    // Fallback: legacy token
    return localStorage.getItem('maa_token');
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Core fetch helper
// ---------------------------------------------------------------------------

export class EdgeApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'EdgeApiError';
    this.status = status;
    this.details = details;
  }
}

/**
 * Generic fetch wrapper that calls a Supabase Edge Function.
 *
 * @param fn    - Edge Function name (e.g. "products", "auth")
 * @param path  - Sub-path after the function name (e.g. "/login", "/:id")
 * @param opts  - Method, body, query params, and optional token override
 * @returns     - The `data` field from the Edge Function response envelope
 */
async function edgeFetch<T = unknown>(
  fn: string,
  path: string = '',
  opts: {
    method?: string;
    body?: Record<string, unknown> | unknown[];
    query?: Record<string, string | number | boolean | undefined | null>;
    token?: string | null;
  } = {},
): Promise<T> {
  const method = opts.method || 'GET';
  const token = opts.token !== undefined ? opts.token : getToken();

  // Build URL with optional query params
  let url = `${EDGE_BASE}/${fn}${path}`;
  if (opts.query) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(opts.query)) {
      if (v !== undefined && v !== null && v !== '') {
        params.set(k, String(v));
      }
    }
    const qs = params.toString();
    if (qs) url += `?${qs}`;
  }

  const anonKey = typeof process !== 'undefined'
    ? process.env?.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
    : '';

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'apikey': anonKey,
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  } else {
    // For unauthenticated calls (login), use anon key as bearer
    headers['Authorization'] = `Bearer ${anonKey}`;
  }

  const fetchOpts: RequestInit = { method, headers };
  if (opts.body && method !== 'GET') {
    fetchOpts.body = JSON.stringify(opts.body);
  }

  const res = await fetch(url, fetchOpts);
  const json = await res.json();

  if (!json.success) {
    throw new EdgeApiError(
      json.message || json.error || `Edge Function error (${fn}${path})`,
      res.status,
      json.errors || json.details,
    );
  }

  return json.data as T;
}

// ---------------------------------------------------------------------------
// Auth — POST /auth/login, POST /auth/logout, GET /auth/me, POST /auth/verify-pin
// ---------------------------------------------------------------------------

export async function login(phone: string, pin: string, outletId: string) {
  const data = await edgeFetch<{
    session: {
      access_token: string;
      refresh_token: string;
      expires_in: number;
      expires_at: number;
    };
    user: {
      id: string;
      name: string;
      phone: string;
      role: string;
      outletId: string;
    };
  }>('auth', '/login', {
    method: 'POST',
    body: { phone, pin, outletId },
    token: null, // No auth needed for login
  });

  // Persist session so subsequent calls can use the token
  if (typeof window !== 'undefined' && data.session) {
    localStorage.setItem('sb-access-token', data.session.access_token);
    localStorage.setItem('maa_token', data.session.access_token);
    localStorage.setItem('maa_user', JSON.stringify(data.user));

    // Establish Supabase client session for auto-refresh and RPC auth
    const { supabase } = await import('./supabaseClient');
    await supabase.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });
  }

  return {
    success: true,
    token: data.session.access_token,
    user: data.user,
    expiresIn: data.session.expires_in,
  };
}

export async function logout() {
  try {
    await edgeFetch('auth', '/logout', { method: 'POST' });
  } finally {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('sb-access-token');
      localStorage.removeItem('maa_token');
      localStorage.removeItem('maa_user');
    }
  }
  return { success: true };
}

export async function getMe() {
  return edgeFetch<{
    id: string;
    name: string;
    phone: string;
    email?: string;
    role: string;
    outletId: string;
    mfaEnabled?: boolean;
    lastActiveAt?: string;
  }>('auth', '/me');
}

export async function verifyPin(pin: string, action: string) {
  return edgeFetch<{
    verified: boolean;
    action: string;
    staffId: string;
    role: string;
  }>('auth', '/verify-pin', {
    method: 'POST',
    body: { pin, action },
  });
}

// ---------------------------------------------------------------------------
// Products — GET /products, POST /products, PUT /products/:id, DELETE /products/:id
// ---------------------------------------------------------------------------

export async function getProducts() {
  return edgeFetch<Array<{
    id: string;
    name: string;
    description?: string;
    price: number;
    categoryId: string;
    categoryName?: string;
    isVeg: boolean;
    isAvailable: boolean;
    kitchenStation: string;
    imageUrl?: string;
    pricePerPiece: number;
    piecesPerPack: number;
    nightSurcharge: number;
    packVariations: unknown[];
    modifiers: unknown[];
  }>>('products');
}

export async function createProduct(data: Record<string, unknown>) {
  // Edge Function expects snake_case body
  const body: Record<string, unknown> = {};
  if (data instanceof FormData) {
    // Convert FormData to plain object with snake_case keys
    body.name = data.get('name');
    body.price = parseFloat(data.get('price') as string);
    body.category_id = data.get('categoryId');
    body.is_veg = data.get('isVeg') === 'true';
    body.kitchen_station = data.get('kitchenStation') || 'hot';
    body.description = data.get('description');
    body.image_url = data.get('imageUrl');
    if (data.get('pricePerPiece')) body.price_per_piece = parseFloat(data.get('pricePerPiece') as string);
    if (data.get('piecesPerPack')) body.pieces_per_pack = parseInt(data.get('piecesPerPack') as string);
    if (data.get('nightSurcharge')) body.night_surcharge_rs = parseFloat(data.get('nightSurcharge') as string);
  } else {
    body.name = data.name;
    body.price = data.price;
    body.category_id = data.categoryId;
    body.is_veg = data.isVeg;
    body.kitchen_station = data.kitchenStation;
    body.description = data.description;
    body.image_url = data.imageUrl;
    if (data.pricePerPiece !== undefined) body.price_per_piece = data.pricePerPiece;
    if (data.piecesPerPack !== undefined) body.pieces_per_pack = data.piecesPerPack;
    if (data.nightSurcharge !== undefined) body.night_surcharge_rs = data.nightSurcharge;
  }
  const product = await edgeFetch<Record<string, unknown>>('products', '', {
    method: 'POST',
    body,
  });
  return { success: true, product };
}

export async function updateProduct(id: string, data: Record<string, unknown>) {
  const body: Record<string, unknown> = {};
  if (data instanceof FormData) {
    if (data.has('name')) body.name = data.get('name');
    if (data.has('price')) body.price = parseFloat(data.get('price') as string);
    if (data.has('categoryId')) body.category_id = data.get('categoryId');
    if (data.has('isVeg')) body.is_veg = data.get('isVeg') === 'true';
    if (data.has('isAvailable')) body.is_available = data.get('isAvailable') === 'true';
    if (data.has('kitchenStation')) body.kitchen_station = data.get('kitchenStation');
    if (data.has('description')) body.description = data.get('description');
    if (data.has('imageUrl')) body.image_url = data.get('imageUrl');
    if (data.has('pricePerPiece')) body.price_per_piece = parseFloat(data.get('pricePerPiece') as string);
    if (data.has('piecesPerPack')) body.pieces_per_pack = parseInt(data.get('piecesPerPack') as string);
    if (data.has('nightSurcharge')) body.night_surcharge_rs = parseFloat(data.get('nightSurcharge') as string);
  } else {
    if (data.name !== undefined) body.name = data.name;
    if (data.price !== undefined) body.price = data.price;
    if (data.categoryId !== undefined) body.category_id = data.categoryId;
    if (data.isVeg !== undefined) body.is_veg = data.isVeg;
    if (data.isAvailable !== undefined) body.is_available = data.isAvailable;
    if (data.kitchenStation !== undefined) body.kitchen_station = data.kitchenStation;
    if (data.description !== undefined) body.description = data.description;
    if (data.imageUrl !== undefined) body.image_url = data.imageUrl;
    if (data.pricePerPiece !== undefined) body.price_per_piece = data.pricePerPiece;
    if (data.piecesPerPack !== undefined) body.pieces_per_pack = data.piecesPerPack;
    if (data.nightSurcharge !== undefined) body.night_surcharge_rs = data.nightSurcharge;
  }
  const product = await edgeFetch<Record<string, unknown>>('products', `/${id}`, {
    method: 'PUT',
    body,
  });
  return { success: true, product };
}

export async function deleteProduct(id: string) {
  await edgeFetch('products', `/${id}`, { method: 'DELETE' });
  return { success: true };
}

// ---------------------------------------------------------------------------
// Categories — GET /categories, POST /categories, PUT /categories/:id, DELETE /categories/:id
// ---------------------------------------------------------------------------

export async function getCategories() {
  return edgeFetch<Array<{
    id: string;
    name: string;
    icon?: string;
    sortOrder: number;
    isActive: boolean;
  }>>('categories');
}

export async function createCategory(name: string) {
  const category = await edgeFetch<Record<string, unknown>>('categories', '', {
    method: 'POST',
    body: { name },
  });
  return { success: true, category };
}

export async function updateCategory(
  id: string,
  data: { name?: string; sortOrder?: number; isActive?: boolean },
) {
  const body: Record<string, unknown> = {};
  if (data.name !== undefined) body.name = data.name;
  if (data.sortOrder !== undefined) body.sort_order = data.sortOrder;
  if (data.isActive !== undefined) body.is_active = data.isActive;

  const category = await edgeFetch<Record<string, unknown>>('categories', `/${id}`, {
    method: 'PUT',
    body,
  });
  return { success: true, category };
}

export async function deleteCategory(id: string) {
  await edgeFetch('categories', `/${id}`, { method: 'DELETE' });
  return { success: true };
}

// ---------------------------------------------------------------------------
// Tables — GET /tables, PUT /tables/:id/status
// ---------------------------------------------------------------------------

export async function getTables() {
  return edgeFetch<Array<{
    id: string;
    number: string;
    name: string;
    capacity: number;
    status: string;
    currentOrderId?: string;
    section?: string;
  }>>('tables');
}

export async function updateTableStatus(tableId: string, status: string) {
  return edgeFetch<Record<string, unknown>>('tables', `/${tableId}/status`, {
    method: 'PUT',
    body: { status },
  });
}

// ---------------------------------------------------------------------------
// Staff — GET /staff, POST /staff, PUT /staff/:id
// ---------------------------------------------------------------------------

export async function getStaff() {
  return edgeFetch<Array<{
    id: string;
    name: string;
    phone: string;
    role: string;
    isActive: boolean;
    outletId: string;
  }>>('staff');
}

export async function createStaff(data: {
  name: string;
  phone: string;
  role: string;
  pin: string;
  outletId?: string;
}) {
  return edgeFetch<{
    id: string;
    name: string;
    phone: string;
    role: string;
    isActive: boolean;
    outletId: string;
  }>('staff', '', {
    method: 'POST',
    body: {
      name: data.name,
      phone: data.phone,
      role: data.role,
      pin: data.pin,
    },
  });
}

export async function updateStaff(
  id: string,
  data: { name?: string; phone?: string; role?: string; pin?: string; isActive?: boolean },
) {
  const body: Record<string, unknown> = {};
  if (data.name !== undefined) body.name = data.name;
  if (data.phone !== undefined) body.phone = data.phone;
  if (data.role !== undefined) body.role = data.role;
  if (data.pin !== undefined) body.pin = data.pin;
  if (data.isActive !== undefined) body.is_active = data.isActive;

  return edgeFetch<{
    id: string;
    name: string;
    phone: string;
    role: string;
    isActive: boolean;
    outletId: string;
  }>('staff', `/${id}`, {
    method: 'PUT',
    body,
  });
}

export async function deleteStaff(id: string) {
  // Staff edge function uses PUT with is_active=false as soft-delete
  return updateStaff(id, { isActive: false });
}

// ---------------------------------------------------------------------------
// Orders — POST /orders, GET /orders, GET /orders/kds, PUT /orders/kds/item,
//           GET /orders/kds/history, POST /orders/kds/recall
// ---------------------------------------------------------------------------

export async function createOrder(order: {
  outletId: string;
  tableId?: string;
  customerId?: string;
  staffId: string;
  orderType: string;
  items: Array<{
    productId: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    saleUnit?: string;
    piecesPerPack?: number;
    variantId?: string;
    nightSurcharge?: number;
  }>;
  guestPhone?: string;
  discountAmount?: number;
  paymentMethod?: string;
}) {
  return edgeFetch<{
    orderId: string;
    orderNumber: number;
    subtotal: number;
    tax: number;
    nightSurcharge: number;
    discount: number;
    total: number;
  }>('orders', '', {
    method: 'POST',
    body: order as unknown as Record<string, unknown>,
  });
}

export async function getOrders(filters?: {
  status?: string;
  date?: string;
  staffId?: string;
  limit?: number;
  offset?: number;
}) {
  return edgeFetch<Array<{
    id: string;
    orderNumber: number;
    tableId?: string;
    customerId?: string;
    orderType: string;
    status: string;
    subtotal: number;
    tax: number;
    discount: number;
    total: number;
    createdAt: string;
    items: Array<{
      id: string;
      productName: string;
      quantity: number;
      unitPrice: number;
      totalPrice: number;
      saleUnit?: string;
    }>;
  }>>('orders', '', {
    query: {
      status: filters?.status,
      date: filters?.date,
      staff_id: filters?.staffId,
      limit: filters?.limit,
      offset: filters?.offset,
    },
  });
}

export async function getKdsOrders(station?: string) {
  return edgeFetch<Array<{
    id: string;
    orderNumber: number;
    tableNumber?: string;
    createdAt: string;
    status: string;
    priority: string;
    items: Array<{
      id: string;
      productName: string;
      quantity: number;
      modifiers: string[];
      notes?: string;
      station: string;
      status: string;
    }>;
  }>>('orders', '/kds', {
    query: { station },
  });
}

export async function updateKdsOrderStatus(
  orderId: string,
  itemId: string,
  status: string,
) {
  return edgeFetch<{ updated: boolean; result: unknown }>('orders', '/kds/item', {
    method: 'PUT',
    body: { orderId, itemId, status },
  });
}

export async function getKdsHistory(limit: number = 20) {
  return edgeFetch<Array<{
    id: string;
    orderNumber: number;
    tableNumber?: string;
    createdAt: string;
    status: string;
    priority: string;
    items: Array<{
      id: string;
      productName: string;
      quantity: number;
      modifiers: string[];
      notes?: string;
      station: string;
      status: string;
    }>;
  }>>('orders', '/kds/history', {
    query: { limit },
  });
}

export async function recallOrder(orderId: string) {
  return edgeFetch<{ recalled: boolean }>('orders', '/kds/recall', {
    method: 'POST',
    body: { orderId },
  });
}

// ---------------------------------------------------------------------------
// Customers — GET /customers/search, POST /customers, GET /customers/:id/stats,
//              GET /customers/guest?phone=
// ---------------------------------------------------------------------------

export async function searchCustomers(query?: string, limit?: number) {
  return edgeFetch<Array<{
    id: string;
    name: string;
    phone: string;
    email?: string;
    loyaltyPoints: number;
    totalOrders: number;
    totalSpent: number;
    lastOrderDate?: string;
    tier: string;
    outletId?: string;
  }>>('customers', '/search', {
    query: { q: query, limit },
  });
}

/** Alias for searchCustomers to match legacy api.ts export name */
export async function getCustomers(query?: string) {
  return searchCustomers(query);
}

export async function upsertCustomer(data: {
  phone: string;
  name: string;
  outletId?: string;
}) {
  return edgeFetch<{
    id: string;
    name: string;
    phone: string;
    loyaltyPoints: number;
    totalOrders: number;
    totalSpent: number;
    tier: string;
    outletId?: string;
  }>('customers', '', {
    method: 'POST',
    body: data,
  });
}

/** Alias for upsertCustomer to match legacy api.ts export name */
export async function saveCustomer(customer: {
  phone?: string;
  name?: string;
  outletId?: string;
}) {
  return upsertCustomer({
    phone: customer.phone || '',
    name: customer.name || '',
    outletId: customer.outletId,
  });
}

export async function getCustomerStats(customerId: string) {
  return edgeFetch<{
    totalVisits: number;
    totalSpent: number;
    averageBill: number;
    lastVisit: string | null;
    visitsThisWeek: number;
    visitsThisMonth: number;
    preferredTime: string;
    visitsByDay: Record<string, number>;
    visitsByHour: Record<string, number>;
    recentOrders: Array<{
      id: string;
      orderNumber: number;
      date: string;
      total: number;
      paymentMethod: string;
    }>;
  }>('customers', `/${customerId}/stats`);
}

export async function getGuestByPhone(phone: string) {
  return edgeFetch<{
    phone: string;
    name: string;
    address?: string;
    totalOrders?: number;
    lastVisit?: string;
  } | null>('customers', '/guest', {
    query: { phone },
  });
}

// ---------------------------------------------------------------------------
// Shifts — GET /shifts/active, POST /shifts/open, POST /shifts/:id/close,
//           GET /shifts/history
// ---------------------------------------------------------------------------

export async function getActiveShift(outletId?: string) {
  return edgeFetch<{
    id: string;
    staffId: string;
    staffName?: string;
    outletId: string;
    openedAt: string;
    openingCash: number;
    status: string;
  } | null>('shifts', '/active');
}

export async function openShift(data: {
  staffId?: string;
  outletId?: string;
  openingCash: number;
}) {
  return edgeFetch<{
    id: string;
    staffId: string;
    staffName?: string;
    outletId: string;
    openedAt: string;
    openingCash: number;
    status: string;
  }>('shifts', '/open', {
    method: 'POST',
    body: {
      openingCash: data.openingCash,
      staffId: data.staffId,
      outletId: data.outletId,
    },
  });
}

export async function closeShift(shiftId: string, closingCash: number) {
  return edgeFetch<{
    id: string;
    staffId: string;
    staffName?: string;
    outletId: string;
    openedAt: string;
    closedAt: string;
    openingCash: number;
    closingCash: number;
    actualCash?: number;
    status: string;
  }>('shifts', `/${shiftId}/close`, {
    method: 'POST',
    body: { closingCash },
  });
}

export async function getShiftHistory(outletId?: string) {
  return edgeFetch<Array<{
    id: string;
    staffId: string;
    staffName?: string;
    outletId: string;
    openedAt: string;
    closedAt?: string;
    openingCash: number;
    closingCash?: number;
    actualCash?: number;
    status: string;
  }>>('shifts', '/history');
}

// ---------------------------------------------------------------------------
// Inventory — GET /inventory, POST /inventory, PUT /inventory/:id,
//              DELETE /inventory/:id, POST /inventory/:id/restock,
//              POST /inventory/:id/wastage, GET /inventory/:id/history,
//              PUT /inventory/:id/adjust
// ---------------------------------------------------------------------------

export async function getStockItems(filters?: {
  category?: string;
  search?: string;
  type?: string;
  limit?: number;
  offset?: number;
}) {
  const result = await edgeFetch<{
    items: Array<{
      id: string;
      name: string;
      category: string;
      currentStock: number;
      minStock: number;
      unit: string;
      pricePerPiece: number;
      piecesPerPack: number;
      sellPrice: number;
      costPrice: number;
      nightSurchargePct: number;
      sku?: string;
      type: string;
      status: string;
      variants: Array<{
        id: string;
        stockItemId: string;
        name: string;
        piecesPerPack: number;
        sellPrice: number;
        currentStock: number;
        isActive: boolean;
      }>;
    }>;
    total: number;
    limit: number;
    offset: number;
  }>('inventory', '', {
    query: {
      category: filters?.category,
      search: filters?.search,
      type: filters?.type,
      limit: filters?.limit,
      offset: filters?.offset,
    },
  });
  // For backward compatibility, return just the items array if no pagination needed
  return result;
}

/** Convenience alias matching legacy getInventory -> getStockItems */
export { getStockItems as getInventory };

export async function createStockItem(data: Record<string, unknown>) {
  return edgeFetch<{ item: Record<string, unknown>; variants: unknown[] }>(
    'inventory',
    '',
    {
      method: 'POST',
      body: data,
    },
  );
}

export async function updateStockItem(id: string, data: Record<string, unknown>) {
  return edgeFetch<{ updated: boolean }>('inventory', `/${id}`, {
    method: 'PUT',
    body: data,
  });
}

export async function deleteStockItem(id: string) {
  return edgeFetch<{ deleted: boolean }>('inventory', `/${id}`, {
    method: 'DELETE',
  });
}

export async function restockItem(data: {
  stockItemId: string;
  variantId?: string;
  quantity: number;
  notes?: string;
}) {
  return edgeFetch<{ restocked: boolean; quantity: number }>(
    'inventory',
    `/${data.stockItemId}/restock`,
    {
      method: 'POST',
      body: {
        quantity: data.quantity,
        variantId: data.variantId,
        notes: data.notes,
      },
    },
  );
}

export async function logWastage(data: {
  stockItemId: string;
  quantity: number;
  reason: string;
  staffId?: string;
}) {
  return edgeFetch<{ logged: boolean; quantity: number; reason: string }>(
    'inventory',
    `/${data.stockItemId}/wastage`,
    {
      method: 'POST',
      body: {
        quantity: data.quantity,
        reason: data.reason,
        staffId: data.staffId,
      },
    },
  );
}

/** Alias matching legacy api.ts name */
export { logWastage as recordWastage };

export async function getInventoryHistory(
  stockItemId: string,
  filters?: {
    actionType?: string;
    dateFrom?: string;
    dateTo?: string;
    limit?: number;
    offset?: number;
  },
) {
  return edgeFetch<{
    history: Array<{
      id: string;
      stockItemId: string;
      itemName: string;
      variantId?: string;
      variantName?: string;
      actionType?: string;
      type?: string;
      quantity?: number;
      quantityBefore?: number;
      quantityAfter?: number;
      quantityChange?: number;
      unitCost?: number;
      unitPrice?: number;
      staffId?: string;
      staffName?: string;
      orderId?: string;
      notes?: string;
      createdAt: string;
    }>;
    total: number;
    limit: number;
    offset: number;
  }>('inventory', `/${stockItemId}/history`, {
    query: {
      action_type: filters?.actionType,
      date_from: filters?.dateFrom,
      date_to: filters?.dateTo,
      limit: filters?.limit,
      offset: filters?.offset,
    },
  });
}

export async function adjustStock(
  stockItemId: string,
  quantity: number,
  reason: string,
) {
  return edgeFetch<{
    adjusted: boolean;
    previousStock: number;
    newStock: number;
    change: number;
    reason: string;
  }>('inventory', `/${stockItemId}/adjust`, {
    method: 'PUT',
    body: { quantity, reason },
  });
}

// ---------------------------------------------------------------------------
// Recipes — GET /recipes/product/:id, POST /recipes/product/:id
// ---------------------------------------------------------------------------

export async function getProductRecipe(productId: string) {
  const result = await edgeFetch<{
    productId: string;
    ingredients: Array<{
      recipeId: string;
      ingredientId: string;
      ingredientName: string;
      ingredientUnit: string;
      quantity: number;
    }>;
  }>('recipes', `/product/${productId}`);
  return result.ingredients;
}

/** Alias for legacy api.ts name */
export { getProductRecipe as getRecipes };

export async function saveProductRecipe(
  productId: string,
  ingredients: Array<{ ingredientId: string; quantity: number }>,
) {
  return edgeFetch<{ productId: string; ingredientCount: number }>(
    'recipes',
    `/product/${productId}`,
    {
      method: 'POST',
      body: { ingredients },
    },
  );
}

/** Alias for legacy api.ts name */
export { saveProductRecipe as saveRecipes };

// ---------------------------------------------------------------------------
// Analytics — GET /analytics/dashboard, GET /analytics/sales,
//              GET /analytics/staff, GET /analytics/inventory
// ---------------------------------------------------------------------------

export async function getDashboard() {
  return edgeFetch<{
    todaySales: number;
    ordersToday: number;
    avgOrderValue: number;
    activeTables: number;
    topProducts: Array<{ name: string; quantity: number }>;
    hourlySales: Array<{ label: string; value: number }>;
    paymentMethods: Array<{ label: string; value: number; color: string }>;
    comparisons: { sales: number; orders: number; avgValue: number };
  }>('analytics', '/dashboard');
}

export async function getSalesAnalytics(
  period: string = 'today',
  options?: { start?: string; end?: string },
) {
  return edgeFetch<{
    period: string;
    startDate: string;
    endDate: string;
    todaySales: number;
    grossSales: number;
    netSales: number;
    totalTax: number;
    totalDiscount: number;
    ordersToday: number;
    avgOrderValue: number;
    hourlySales: Array<{ label: string; value: number }>;
    paymentMethods: Array<{ label: string; value: number; color: string }>;
    topItems: Array<{ label: string; value: number }>;
    staffPerformance: Array<{ name: string; orders: number; sales: number }>;
    comparisons: { sales: number; orders: number; avgValue: number };
  }>('analytics', '/sales', {
    query: {
      period,
      start: options?.start,
      end: options?.end,
    },
  });
}

/** Alias matching legacy getAnalytics function name */
export async function getAnalytics(
  period: 'today' | 'week' | 'month' | 'custom' = 'today',
  customStart?: Date,
  customEnd?: Date,
) {
  return getSalesAnalytics(period, {
    start: customStart?.toISOString().split('T')[0],
    end: customEnd?.toISOString().split('T')[0],
  });
}

export async function getStaffPerformance(
  range: 'today' | 'week' | 'month' = 'today',
) {
  return edgeFetch<{
    period: string;
    staffCount: number;
    totalOrders: number;
    totalSales: number;
    staff: Array<{
      name: string;
      role: string;
      orders: number;
      sales: number;
      itemsSold: number;
      avgOrderValue: number;
    }>;
  }>('analytics', '/staff', {
    query: { period: range },
  });
}

export async function getInventoryAnalytics(days: number = 30) {
  return edgeFetch<{
    period: string;
    totalItems: number;
    totalStockValueCost: number;
    totalStockValueRetail: number;
    potentialProfit: number;
    lowStockCount: number;
    totalWastageQty: number;
    topWastage: Array<{ name: string; total: number }>;
    topSellers: Array<{ name: string; soldCount: number }>;
    slowMovers: Array<{ name: string; currentStock: number }>;
    consumptionByDay: Array<{ date: string; quantity: number }>;
    stockByCategory: Array<{
      category: string;
      count: number;
      value: number;
      lowStock: number;
    }>;
  }>('analytics', '/inventory', {
    query: { days },
  });
}

// ---------------------------------------------------------------------------
// Modifiers — GET /modifiers, POST /modifiers/groups, POST /modifiers/options,
//              POST /modifiers/link, GET /modifiers/product/:id
// ---------------------------------------------------------------------------

export async function getModifierGroups() {
  return edgeFetch<Array<{
    id: string;
    name: string;
    minSelect: number;
    maxSelect: number;
    options: Array<{
      id: string;
      groupId: string;
      name: string;
      price: number;
    }>;
  }>>('modifiers');
}

export async function createModifierGroup(data: {
  name: string;
  minSelect?: number;
  maxSelect?: number;
}) {
  return edgeFetch<{
    id: string;
    name: string;
    minSelect: number;
    maxSelect: number;
    options: unknown[];
  }>('modifiers', '/groups', {
    method: 'POST',
    body: {
      name: data.name,
      min_select: data.minSelect ?? 0,
      max_select: data.maxSelect ?? 1,
    },
  });
}

export async function addModifierOption(data: {
  groupId: string;
  name: string;
  price: number;
}) {
  return edgeFetch<{
    id: string;
    groupId: string;
    name: string;
    price: number;
  }>('modifiers', '/options', {
    method: 'POST',
    body: {
      group_id: data.groupId,
      name: data.name,
      price: data.price,
    },
  });
}

export async function linkModifier(productId: string, groupId: string) {
  return edgeFetch<{ linked: boolean }>('modifiers', '/link', {
    method: 'POST',
    body: {
      product_id: productId,
      group_id: groupId,
    },
  });
}

export async function getProductModifiers(productId: string) {
  return edgeFetch<Array<{
    id: string;
    name: string;
    minSelect: number;
    maxSelect: number;
    options: Array<{
      id: string;
      groupId: string;
      name: string;
      price: number;
    }>;
  }>>('modifiers', `/product/${productId}`);
}

export async function getModifierOptions(groupId: string) {
  // Edge Function returns options as part of the group listing
  // Filter from the full groups list
  const groups = await getModifierGroups();
  const group = groups.find((g) => g.id === groupId);
  return group?.options || [];
}

// ---------------------------------------------------------------------------
// Stock Categories — GET /stock-categories, POST /stock-categories
// ---------------------------------------------------------------------------

export async function getStockCategories() {
  return edgeFetch<Array<{
    id: string;
    name: string;
    type: string;
    icon?: string;
    hasNightPricing: boolean;
  }>>('stock-categories');
}

export async function createStockCategory(data: {
  name: string;
  type?: string;
  icon?: string;
  hasNightPricing?: boolean;
}) {
  return edgeFetch<{
    id: string;
    name: string;
    type: string;
    icon?: string;
    hasNightPricing: boolean;
  }>('stock-categories', '', {
    method: 'POST',
    body: {
      name: data.name,
      type: data.type,
      icon: data.icon,
      hasNightPricing: data.hasNightPricing,
    },
  });
}

// ---------------------------------------------------------------------------
// Stubs for functions that exist in legacy api.ts but have no Edge Function yet.
// These return empty/default values so imports don't break during migration.
// ---------------------------------------------------------------------------

export async function getDiscounts() {
  return [];
}

export async function getRolePermissions() {
  return {};
}

export async function getOutletSettings(_id: string) {
  return {};
}

export async function updateOutletSettings(_settings: unknown) {
  return {};
}

export async function getIngredients() {
  const result = await getStockItems({ type: 'ingredient' });
  return result.items || [];
}

export async function getStations(outletId: string) {
  // No dedicated edge function for stations yet — stub
  return [];
}

export async function getWastageLog() {
  // No dedicated edge function — stub returning empty
  return [];
}

export async function getPurchaseOrders() {
  return [];
}
