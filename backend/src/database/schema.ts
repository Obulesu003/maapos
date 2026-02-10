/**
 * Drizzle ORM Schema - MAA POS
 * TypeScript Type-Safe Database Layer
 */

import { pgTable, uuid, varchar, text, boolean, integer, decimal, timestamp, jsonb, serial, uniqueIndex, index, primaryKey } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// ============================================
// CORE TABLES
// ============================================

export const outlets = pgTable('outlets', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull(),
  address: text('address'),
  phone: varchar('phone', { length: 20 }),
  gstNumber: varchar('gst_number', { length: 20 }),
  isActive: boolean('is_active').default(true),
  settings: jsonb('settings').default({}),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const staff = pgTable('staff', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id),
  name: varchar('name', { length: 100 }).notNull(),
  phone: varchar('phone', { length: 20 }).unique(),
  email: varchar('email', { length: 100 }),
  pin: varchar('pin', { length: 255 }).notNull(),
  role: varchar('role', { length: 20 }).notNull(), // waiter, captain, manager, admin
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  phoneIdx: index('staff_phone_idx').on(table.phone),
}));

export const categories = pgTable('categories', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id),
  name: varchar('name', { length: 100 }).notNull(),
  sortOrder: integer('sort_order').default(0),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => ({
  outletIdIdx: index('categories_outlet_id_idx').on(table.outletId),
}));

export const products = pgTable('products', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id),
  categoryId: uuid('category_id').references(() => categories.id),
  name: varchar('name', { length: 100 }).notNull(),
  description: text('description'),
  price: decimal('price', { precision: 10, scale: 2 }).notNull(),
  isVeg: boolean('is_veg').default(false),
  kitchenStation: varchar('kitchen_station', { length: 20 }).default('hot'),
  imageUrl: text('image_url'),
  isAvailable: boolean('is_available').default(true),
  sortOrder: integer('sort_order').default(0),
  nightSurchargeRs: decimal('night_surcharge_rs', { precision: 10, scale: 2 }).default('0'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  outletIdIdx: index('products_outlet_id_idx').on(table.outletId),
}));

export const ingredients = pgTable('ingredients', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id),
  name: varchar('name', { length: 100 }).notNull(),
  category: varchar('category', { length: 50 }),
  currentStock: integer('current_stock').default(0),
  minStock: decimal('min_stock', { precision: 10, scale: 3 }).default('0'),
  unit: varchar('unit', { length: 20 }).notNull(),
  costPerUnit: decimal('cost_per_unit', { precision: 10, scale: 2 }).default('0'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const recipes = pgTable('recipes', {
  id: uuid('id').primaryKey().defaultRandom(),
  productId: uuid('product_id').references(() => products.id, { onDelete: 'cascade' }),
  ingredientId: uuid('ingredient_id').references(() => stockItems.id), // Changed to stockItems
  quantity: decimal('quantity', { precision: 10, scale: 3 }).notNull(),
});

export const customers = pgTable('customers', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id),
  name: varchar('name', { length: 100 }),
  phone: varchar('phone', { length: 20 }).unique().notNull(),
  email: varchar('email', { length: 100 }),
  loyaltyPoints: integer('loyalty_points').default(0),
  tier: varchar('tier', { length: 20 }).default('bronze'),
  totalVisits: integer('total_visits').default(0),
  totalSpent: decimal('total_spent', { precision: 12, scale: 2 }).default('0'),
  lastVisit: timestamp('last_visit'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  phoneIdx: index('customers_phone_idx').on(table.phone),
}));

// ============================================
// ORDERS
// ============================================

export const tables = pgTable('tables', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id),
  name: varchar('name', { length: 20 }).notNull(),
  capacity: integer('capacity').default(4),
  section: varchar('section', { length: 50 }).default('indoor'),
  status: varchar('status', { length: 20 }).default('vacant'),
  currentOrderId: uuid('current_order_id'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const orders = pgTable('orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id),
  tableId: uuid('table_id').references(() => tables.id),
  customerId: uuid('customer_id').references(() => customers.id),
  staffId: uuid('staff_id').references(() => staff.id),
  orderNumber: serial('order_number'),
  orderType: varchar('order_type', { length: 20 }).default('dine_in'),
  subtotal: decimal('subtotal', { precision: 12, scale: 2 }).default('0'),
  taxAmount: decimal('tax_amount', { precision: 12, scale: 2 }).default('0'),
  discountAmount: decimal('discount_amount', { precision: 12, scale: 2 }).default('0'),
  totalAmount: decimal('total_amount', { precision: 12, scale: 2 }).default('0'),
  paymentMethod: varchar('payment_method', { length: 20 }),
  paymentStatus: varchar('payment_status', { length: 20 }).default('pending'),
  status: varchar('status', { length: 20 }).default('active'),
  notes: text('notes'),
  externalOrderId: varchar('external_order_id', { length: 50 }),
  aggregatorPlatform: varchar('aggregator_platform', { length: 20 }),
  syncStatus: varchar('sync_status', { length: 20 }).default('synced'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  outletCreatedIdx: index('orders_outlet_id_created_at_idx').on(table.outletId, table.createdAt),
}));

export const orderItems = pgTable('order_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'cascade' }),
  productId: uuid('product_id').references(() => products.id),
  productName: varchar('product_name', { length: 100 }).notNull(),
  quantity: integer('quantity').notNull(),
  unitPrice: decimal('unit_price', { precision: 10, scale: 2 }).notNull(),
  totalPrice: decimal('total_price', { precision: 10, scale: 2 }).notNull(),
  modifiers: jsonb('modifiers').default([]),
  notes: text('notes'),
  kitchenStation: varchar('kitchen_station', { length: 20 }),
  stationId: uuid('station_id').references(() => kitchenStations.id),
  saleUnit: varchar('sale_unit', { length: 20 }).default('piece'),
  kotStatus: varchar('kot_status', { length: 20 }).default('pending'),
  kdsStatus: varchar('kds_status', { length: 20 }).default('pending'), // pending, in-progress, ready, bumped
  kotPrintedAt: timestamp('kot_printed_at'),
  startedAt: timestamp('started_at'),
  bumpedAt: timestamp('bumped_at'),
  recalledAt: timestamp('recalled_at'),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => ({
  orderIdIdx: index('order_items_order_id_idx').on(table.orderId),
  stationIdIdx: index('order_items_station_id_idx').on(table.stationId),
}));

// ============================================
// KITCHEN DISPLAY SYSTEM
// ============================================

export const kitchenStations = pgTable('kitchen_stations', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id),
  name: varchar('name', { length: 50 }).notNull(),
  emoji: varchar('emoji', { length: 10 }),
  displayOrder: integer('display_order').default(0),
  isActive: boolean('is_active').default(true),
  targetTatMinutes: integer('target_tat_minutes').default(10),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  outletIdIdx: index('kitchen_stations_outlet_id_idx').on(table.outletId),
}));

export const productStations = pgTable('product_stations', {
  productId: uuid('product_id').references(() => products.id, { onDelete: 'cascade' }).notNull(),
  stationId: uuid('station_id').references(() => kitchenStations.id, { onDelete: 'cascade' }).notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.productId, table.stationId] }),
  productIdIdx: index('product_stations_product_id_idx').on(table.productId),
  stationIdIdx: index('product_stations_station_id_idx').on(table.stationId),
}));

export const aggregatorOrders = pgTable('aggregator_orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id),
  platform: varchar('platform', { length: 20 }).notNull(), // swiggy, zomato
  externalOrderId: varchar('external_order_id', { length: 50 }).notNull(),
  customerName: varchar('customer_name', { length: 100 }),
  items: jsonb('items').default([]),
  totalAmount: decimal('total_amount', { precision: 12, scale: 2 }).default('0'),
  status: varchar('status', { length: 20 }).default('pending'), // pending, accepted, preparing, ready, picked_up, rejected
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// ============================================
// OPERATIONS
// ============================================

export const shifts = pgTable('shifts', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id),
  staffId: uuid('staff_id').references(() => staff.id),
  clockIn: timestamp('clock_in').notNull(),
  clockOut: timestamp('clock_out'),
  openingCash: decimal('opening_cash', { precision: 10, scale: 2 }),
  closingCash: decimal('closing_cash', { precision: 10, scale: 2 }),
  status: varchar('status', { length: 20 }).default('active'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id),
  staffId: uuid('staff_id').references(() => staff.id),
  action: varchar('action', { length: 50 }).notNull(),
  entityType: varchar('entity_type', { length: 50 }),
  entityId: uuid('entity_id'),
  details: jsonb('details'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const syncQueue = pgTable('sync_queue', {
  id: serial('id').primaryKey(),
  entityType: varchar('entity_type', { length: 50 }).notNull(),
  entityId: varchar('entity_id', { length: 50 }).notNull(),
  operation: varchar('operation', { length: 20 }).notNull(),
  payload: jsonb('payload').notNull(),
  status: varchar('status', { length: 20 }).default('pending'),
  retryCount: integer('retry_count').default(0),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at').defaultNow(),
  processedAt: timestamp('processed_at'),
});
export const discounts = pgTable('discounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id),
  name: varchar('name', { length: 100 }).notNull(),
  type: varchar('type', { length: 20 }).default('percentage'), // percentage, fixed
  value: decimal('value', { precision: 10, scale: 2 }).notNull(),
  minOrderAmount: decimal('min_order_amount', { precision: 10, scale: 2 }).default('0'),
  validUntil: timestamp('valid_until'),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

// ============================================
// STOCK MANAGEMENT (New Inventory System)
// ============================================

export const stockCategories = pgTable('stock_categories', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id),
  name: varchar('name', { length: 100 }).notNull(), // "Cigarettes", "Pan Masala", "Vegetables"
  type: varchar('type', { length: 20 }).default('sellable'), // sellable, ingredient, both
  icon: varchar('icon', { length: 50 }), // Emoji like 🚬
  hasNightPricing: boolean('has_night_pricing').default(false), // Only apply night surcharge to this category
  sortOrder: integer('sort_order').default(0),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const stockItems = pgTable('stock_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id),
  categoryId: uuid('category_id').references(() => stockCategories.id), // Link to stockCategories
  category: varchar('category', { length: 50 }).notNull(), // Legacy: Cigarettes, Coffee, etc.
  type: varchar('type', { length: 20 }).default('sellable'), // sellable, ingredient, both
  name: varchar('name', { length: 100 }).notNull(),
  sku: varchar('sku', { length: 50 }),
  description: text('description'),
  unit: varchar('unit', { length: 20 }).notNull().default('pc'), // pc, kg, L, cup
  piecesPerPack: integer('pieces_per_pack').default(1), // 10, 20 for cigarettes
  currentStock: integer('current_stock').default(0),
  minStock: integer('min_stock').default(5),
  costPrice: decimal('cost_price', { precision: 10, scale: 2 }).default('0'),
  pricePerPiece: decimal('price_per_piece', { precision: 10, scale: 2 }), // Base price per single piece
  sellPrice: decimal('sell_price', { precision: 10, scale: 2 }).notNull(), // Total pack price
  nightSurchargeRs: decimal('night_surcharge_rs', { precision: 10, scale: 2 }).default('0'), // ₹ per piece at night
  hasNightPricing: boolean('has_night_pricing').default(false), // Apply night surcharge to this item
  imageUrl: text('image_url'),
  expiryDate: timestamp('expiry_date'), // For perishables
  supplierId: uuid('supplier_id'), // Future: link to suppliers table
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  outletIdIdx: index('stock_items_outlet_id_idx').on(table.outletId),
}));

export const stockVariants = pgTable('stock_variants', {
  id: uuid('id').primaryKey().defaultRandom(),
  stockItemId: uuid('stock_item_id').references(() => stockItems.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 50 }).notNull(), // "10 Pack", "20 Pack", "Small", "Large"
  quantityInPack: integer('quantity_in_pack').default(1), // 10, 20 for cigarettes
  priceMultiplier: decimal('price_multiplier', { precision: 5, scale: 2 }).default('1.00'), // 1.9 for 20pc (discount)
  sellPrice: decimal('sell_price', { precision: 10, scale: 2 }), // Override price (optional)
  currentStock: integer('current_stock').default(0),
  sku: varchar('sku', { length: 50 }),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const inventoryTransactions = pgTable('inventory_transactions', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id),
  stockItemId: uuid('stock_item_id').references(() => stockItems.id),
  variantId: uuid('variant_id').references(() => stockVariants.id),
  type: varchar('type', { length: 20 }).notNull(), // purchase, sale, adjustment, wastage, return
  quantity: integer('quantity').notNull(), // positive for in, negative for out
  orderId: uuid('order_id').references(() => orders.id),
  staffId: uuid('staff_id').references(() => staff.id),
  notes: text('notes'),
  costAtTime: decimal('cost_at_time', { precision: 10, scale: 2 }),
  createdAt: timestamp('created_at').defaultNow(),
});


// ============================================
// MODIFIERS
// ============================================

export const modifierGroups = pgTable('modifier_groups', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id),
  name: varchar('name', { length: 100 }).notNull(),
  minSelect: integer('min_select').default(0), // 0 = optional
  maxSelect: integer('max_select').default(1), // 1 = single choice, >1 = multi
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const modifierOptions = pgTable('modifier_options', {
  id: uuid('id').primaryKey().defaultRandom(),
  groupId: uuid('group_id').references(() => modifierGroups.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 100 }).notNull(),
  price: decimal('price', { precision: 10, scale: 2 }).default('0'),
  sortOrder: integer('sort_order').default(0),
  isAvailable: boolean('is_available').default(true),
});

export const productModifiers = pgTable('product_modifiers', {
  id: uuid('id').primaryKey().defaultRandom(),
  productId: uuid('product_id').references(() => products.id, { onDelete: 'cascade' }),
  groupId: uuid('group_id').references(() => modifierGroups.id, { onDelete: 'cascade' }),
  sortOrder: integer('sort_order').default(0),
});

// ============================================
// PURCHASE ORDERS
// ============================================

export const purchaseOrders = pgTable('purchase_orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  outletId: uuid('outlet_id').references(() => outlets.id),
  supplierName: varchar('supplier_name', { length: 100 }).notNull(),
  status: varchar('status', { length: 20 }).default('draft'), // draft, ordered, received, cancelled
  totalAmount: decimal('total_amount', { precision: 12, scale: 2 }).default('0'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const purchaseOrderItems = pgTable('purchase_order_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  purchaseOrderId: uuid('purchase_order_id').references(() => purchaseOrders.id, { onDelete: 'cascade' }),
  stockItemId: uuid('stock_item_id').references(() => stockItems.id),
  quantity: decimal('quantity', { precision: 10, scale: 3 }).notNull(),
  unitCost: decimal('unit_cost', { precision: 10, scale: 2 }).notNull(),
  totalCost: decimal('total_cost', { precision: 12, scale: 2 }).notNull(),
});

// ============================================
// RELATIONS (Kitchen Display System)
// ============================================

export const kitchenStationsRelations = relations(kitchenStations, ({ one, many }) => ({
  outlet: one(outlets, { fields: [kitchenStations.outletId], references: [outlets.id] }),
  productStations: many(productStations),
  orderItems: many(orderItems),
}));

export const productStationsRelations = relations(productStations, ({ one }) => ({
  product: one(products, { fields: [productStations.productId], references: [products.id] }),
  station: one(kitchenStations, { fields: [productStations.stationId], references: [kitchenStations.id] }),
}));
