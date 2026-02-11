/**
 * Zod Validation Schemas
 * Request/Response Type Validation
 */

import { z } from 'zod';

// ============================================
// ORDER SCHEMAS
// ============================================

export const CreateOrderSchema = z.object({
  outletId: z.string().uuid(),
  tableId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  staffId: z.string().uuid(),
  orderType: z.enum(['dine_in', 'takeaway', 'delivery', 'aggregator']).default('dine_in'),
  items: z.array(z.object({
    productId: z.string().uuid(),
    productName: z.string(),
    quantity: z.coerce.number().positive(),
    unitPrice: z.coerce.number().nonnegative(),
    modifiers: z.array(z.object({
      name: z.string(),
      description: z.string().optional(),
      price: z.coerce.number().nonnegative().optional(),
      type: z.string().optional(),
      stockItemId: z.string().uuid().optional(),
      variantId: z.string().uuid().optional(),
    })).optional().default([]),
    saleUnit: z.enum(['pack', 'piece']).optional(),
    notes: z.string().optional(),
  })).min(1, 'Order must have at least one item'),
  notes: z.string().optional(),
});

export const UpdateOrderStatusSchema = z.object({
  orderId: z.string().uuid(),
  status: z.enum(['active', 'completed', 'cancelled']),
});

// ============================================
// CUSTOMER SCHEMAS
// ============================================

export const CreateCustomerSchema = z.object({
  outletId: z.string().uuid(),
  name: z.string().min(1).max(100),
  phone: z.string().regex(/^\d{10}$/, 'Phone must be 10 digits'),
  email: z.string().email().optional(),
});

export const UpdateLoyaltySchema = z.object({
  customerId: z.string().uuid(),
  points: z.number().int(),
  action: z.enum(['add', 'redeem']),
});

// ============================================
// PRODUCT SCHEMAS
// ============================================

export const CreateProductSchema = z.object({
  outletId: z.string().uuid(),
  categoryId: z.string().uuid(),
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  price: z.number().positive(),
  isVeg: z.boolean().default(false),
  kitchenStation: z.enum(['hot', 'cold', 'bar', 'prep']).default('hot'),
  imageUrl: z.string().url().optional(),
});

export const UpdateProductSchema = CreateProductSchema.partial().extend({
  productId: z.string().uuid(),
});

// ============================================
// INVENTORY SCHEMAS
// ============================================

export const StockAdjustmentSchema = z.object({
  ingredientId: z.string().uuid(),
  quantity: z.number(),
  reason: z.enum(['purchase', 'wastage', 'transfer', 'adjustment']),
  notes: z.string().optional(),
});

// ============================================
// STAFF SCHEMAS
// ============================================

export const StaffLoginSchema = z.object({
  phone: z.string().min(3).max(50),  // Allow any characters (alphanumeric + special chars + spaces)
  pin: z.string().min(4).max(50),    // Allow any characters for custom passwords
  outletId: z.string().uuid(),
});

// Types derived from schemas
export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;
export type CreateCustomerInput = z.infer<typeof CreateCustomerSchema>;
export type CreateProductInput = z.infer<typeof CreateProductSchema>;
