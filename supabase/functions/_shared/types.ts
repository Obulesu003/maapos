/**
 * Shared TypeScript types for Supabase Edge Functions.
 * These mirror the frontend types and database schema for consistency.
 */

// ── Auth & Users ───────────────────────────────────────────────────────

export interface AuthUser {
  userId: string;
  staffId: string;
  outletId: string;
  role: string;
  name?: string;
  phone?: string;
}

export type StaffRole =
  | "waiter"
  | "captain"
  | "bartender"
  | "kitchen"
  | "manager"
  | "admin"
  | "super_admin"
  | "org_admin";

export const MANAGER_ROLES: StaffRole[] = [
  "manager",
  "admin",
  "super_admin",
  "org_admin",
];

export const ADMIN_ROLES: StaffRole[] = [
  "admin",
  "super_admin",
  "org_admin",
];

/** Check if a role has manager-level access (manager, admin, super_admin, org_admin) */
export function isManagerRole(role: string): boolean {
  return MANAGER_ROLES.includes(role as StaffRole);
}

/** Check if a role has admin-level access (admin, super_admin, org_admin) */
export function isAdminRole(role: string): boolean {
  return ADMIN_ROLES.includes(role as StaffRole);
}

// ── Products ───────────────────────────────────────────────────────────

export interface Product {
  id: string;
  name: string;
  description?: string | null;
  price: number;
  categoryId: string | null;
  categoryName?: string | null;
  isVeg: boolean;
  isAvailable: boolean;
  isArchived: boolean;
  kitchenStation: string;
  imageUrl?: string | null;
  pricePerPiece: number;
  piecesPerPack: number;
  nightSurcharge: number;
  sortOrder: number;
  packVariations: PackVariation[];
  modifiers: ModifierGroup[];
  outletId: string;
}

export interface PackVariation {
  name: string;
  price: number;
  piecesPerPack: number;
}

export interface ModifierGroup {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  options: ModifierOption[];
}

export interface ModifierOption {
  id: string;
  groupId: string;
  name: string;
  price: number;
}

// ── Categories ─────────────────────────────────────────────────────────

export interface Category {
  id: string;
  name: string;
  icon?: string | null;
  sortOrder: number;
  isActive: boolean;
  outletId: string;
}

// ── Orders ─────────────────────────────────────────────────────────────

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "ready"
  | "served"
  | "completed"
  | "cancelled";

export type OrderType = "dine_in" | "takeaway" | "delivery" | "aggregator";

export interface Order {
  id: string;
  orderNumber: number;
  outletId: string;
  tableId?: string | null;
  customerId?: string | null;
  staffId: string;
  orderType: OrderType;
  status: OrderStatus;
  subtotal: number;
  tax: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod: string;
  guestPhone?: string | null;
  createdAt: string;
  updatedAt?: string;
  items: OrderItem[];
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  saleUnit: string;
  piecesPerPack?: number | null;
  variantId?: string | null;
  notes?: string | null;
  station?: string | null;
  status?: string;
}

export interface CreateOrderPayload {
  outletId: string;
  staffId: string;
  orderType: OrderType;
  items: CreateOrderItem[];
  tableId?: string;
  customerId?: string;
  guestPhone?: string;
  discountAmount?: number;
  paymentMethod?: string;
}

export interface CreateOrderItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  saleUnit?: string;
  piecesPerPack?: number;
  variantId?: string;
  nightSurcharge?: number;
}

// ── Staff ──────────────────────────────────────────────────────────────

export interface Staff {
  id: string;
  name: string;
  phone: string;
  role: StaffRole;
  pin: string;
  isActive: boolean;
  outletId: string;
}

// ── Inventory / Stock ──────────────────────────────────────────────────

export interface StockItem {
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
  sku?: string | null;
  type: string;
  isActive: boolean;
  outletId: string;
  variants: StockVariant[];
}

export interface StockVariant {
  id: string;
  stockItemId: string;
  name: string;
  piecesPerPack: number;
  sellPrice: number;
  currentStock: number;
  isActive: boolean;
}

export interface InventoryTransaction {
  id: string;
  stockItemId: string;
  variantId?: string | null;
  type: "purchase" | "sale" | "wastage" | "adjustment";
  quantity: number;
  notes?: string | null;
  staffId?: string | null;
  createdAt: string;
}

// ── Analytics ──────────────────────────────────────────────────────────

export interface DashboardSummary {
  todaySales: number;
  ordersToday: number;
  avgOrderValue: number;
  activeTables: number;
  topProducts: Array<{ name: string; quantity: number }>;
  hourlySales: Array<{ label: string; value: number }>;
  paymentMethods: Array<{ label: string; value: number; color: string }>;
  comparisons: {
    sales: number;
    orders: number;
    avgValue: number;
  };
}

export interface SalesAnalytics {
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
  comparisons: {
    sales: number;
    orders: number;
    avgValue: number;
  };
}

export interface StaffPerformanceData {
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
}

// ── Pagination ─────────────────────────────────────────────────────────

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

// ── KDS ────────────────────────────────────────────────────────────────

export interface KdsOrder {
  id: string;
  orderNumber: number;
  tableNumber?: string;
  createdAt: string;
  status: string;
  priority: string;
  items: KdsOrderItem[];
}

export interface KdsOrderItem {
  id: string;
  productName: string;
  quantity: number;
  modifiers: string[];
  notes?: string;
  station: string;
  status: string;
}

// ── Utility Types ──────────────────────────────────────────────────────

/** Extract URL path parameters (e.g. /products/:id -> { id: string }) */
export interface RouteParams {
  id?: string;
  action?: string;
}

/** Standard query parameter types for list endpoints */
export interface ListQueryParams {
  limit?: number;
  offset?: number;
  search?: string;
  status?: string;
  category?: string;
  date?: string;
  dateFrom?: string;
  dateTo?: string;
}
