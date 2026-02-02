/**
 * API: Create Order
 * OPTIMIZED: Batch recipe queries to avoid N+1
 * ENHANCED: Also deducts from stock_items when applicable
 */

import { app } from '@azure/functions';
import { db, orders, orderItems, products, recipes, ingredients, stockItems, inventoryTransactions } from '../database/db';
import { CreateOrderSchema } from '../middleware/validation';
import { withAuth, getOutletId, AuthenticatedRequest } from '../middleware/auth';
import { eq, sql, inArray } from 'drizzle-orm';
import { logAudit } from '../middleware/audit';

app.http('createOrder', {
  methods: ['POST'],
  authLevel: 'anonymous', // Auth handled by middleware
  handler: withAuth(async (request: AuthenticatedRequest, context) => {
    try {
      // 1. Parse and validate request body
      const body = await request.json();
      const validation = CreateOrderSchema.safeParse(body);

      if (!validation.success) {
        return {
          status: 400,
          jsonBody: {
            error: 'Validation failed',
            details: validation.error.flatten()
          },
        };
      }

      const orderData = validation.data;
      const outletId = getOutletId(request);

      // 2A. Check if it's night time (12AM - 6AM) for surcharge
      const now = new Date();
      const hour = now.getHours();
      const isNightTime = hour >= 0 && hour < 6; // 12AM to 6AM
      let nightSurchargeApplied = 0;

      // 2B. Apply night surcharge to stock items if applicable
      if (isNightTime) {
        for (const item of orderData.items) {
          // Check if any modifier is a stock item with night pricing
          if (item.modifiers) {
            for (const mod of item.modifiers) {
              if (mod.type === 'stockItem' && mod.stockItemId) {
                // Fetch stock item to get night surcharge
                const [stockItem] = await db
                  .select({
                    hasNightPricing: stockItems.hasNightPricing,
                    nightSurchargeRs: stockItems.nightSurchargeRs,
                    pricePerPiece: stockItems.pricePerPiece,
                  })
                  .from(stockItems)
                  .where(eq(stockItems.id, mod.stockItemId))
                  .limit(1);

                if (stockItem?.hasNightPricing && stockItem.nightSurchargeRs) {
                  const surcharge = Number(stockItem.nightSurchargeRs);
                  mod.price = (mod.price || 0) + surcharge; // Add surcharge to price
                  nightSurchargeApplied += surcharge * item.quantity;
                }
              }
            }
          }
        }
      }

      // 2. Calculate totals
      let subtotal = 0;
      for (const item of orderData.items) {
        subtotal += item.unitPrice * item.quantity;
      }
      const taxAmount = subtotal * 0.05; // 5% GST
      const totalAmount = subtotal + taxAmount;

      // 3. OPTIMIZATION: Batch fetch all recipes for all products in ONE query
      const productIds = orderData.items.map(item => item.productId);
      const allRecipes = await db
        .select({
          productId: recipes.productId,
          ingredientId: recipes.ingredientId,
          quantity: recipes.quantity,
        })
        .from(recipes)
        .where(inArray(recipes.productId, productIds));

      // Group recipes by product
      const recipesByProduct = new Map<string, any[]>();
      for (const recipe of allRecipes) {
        if (!recipe.productId || !recipe.ingredientId) continue;
        const existing = recipesByProduct.get(recipe.productId) || [];
        existing.push(recipe);
        recipesByProduct.set(recipe.productId, existing);
      }

      // 4. Insert Order (Transaction)
      const result = await db.transaction(async (tx) => {
        // Insert order
        const [newOrder] = await tx.insert(orders).values({
          outletId: outletId,
          tableId: orderData.tableId,
          customerId: orderData.customerId,
          staffId: orderData.staffId,
          orderType: orderData.orderType,
          subtotal: subtotal.toString(),
          taxAmount: taxAmount.toString(),
          totalAmount: totalAmount.toString(),
          notes: orderData.notes,
        }).returning({ id: orders.id, orderNumber: orders.orderNumber });

        // Batch insert all items
        const itemsToInsert = orderData.items.map(item => ({
          orderId: newOrder.id,
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: item.unitPrice.toString(),
          totalPrice: (item.unitPrice * item.quantity).toString(),
          modifiers: item.modifiers || [],
          notes: item.notes,
        }));

        await tx.insert(orderItems).values(itemsToInsert as any);

        // OPTIMIZATION: Batch update inventory
        // Collect all ingredient updates
        const ingredientUpdates = new Map<string, number>();

        for (const item of orderData.items) {
          const productRecipes = recipesByProduct.get(item.productId) || [];
          for (const recipe of productRecipes) {
            if (!recipe.ingredientId) continue;
            const currentDeduction = ingredientUpdates.get(recipe.ingredientId) || 0;
            ingredientUpdates.set(
              recipe.ingredientId,
              currentDeduction + (Number(recipe.quantity) * item.quantity)
            );
          }
        }

        // Execute all ingredient deductions
        for (const [ingredientId, totalDeduction] of ingredientUpdates) {
          await tx
            .update(stockItems)
            .set({
              currentStock: sql`${stockItems.currentStock} - ${totalDeduction}`,
              updatedAt: new Date(),
            })
            .where(eq(stockItems.id, ingredientId));
        }

        // STOCK ITEMS: Deduct from stockItems if order contains stock item IDs
        // Check if any items have stockItemId in modifiers or notes
        for (const item of orderData.items) {
          // Parse stockItemId from item if present (e.g., for cigarettes, packaged goods)
          const stockItemId = item.modifiers?.find((m: any) => m.type === 'stockItem')?.stockItemId;
          const variantId = item.modifiers?.find((m: any) => m.type === 'stockItem')?.variantId;

          if (stockItemId) {
            if (variantId) {
              // Deduct from variant
              await tx.execute(sql`
                UPDATE stock_variants 
                SET current_stock = current_stock - ${item.quantity}
                WHERE id = ${variantId}
              `);
            } else {
              // Deduct from main stock item
              await tx
                .update(stockItems)
                .set({
                  currentStock: sql`${stockItems.currentStock} - ${item.quantity}`,
                  updatedAt: new Date(),
                })
                .where(eq(stockItems.id, stockItemId));
            }

            // Log the transaction
            await tx.insert(inventoryTransactions).values({
              outletId,
              stockItemId,
              variantId,
              type: 'sale',
              quantity: -item.quantity,
              orderId: newOrder.id,
              staffId: orderData.staffId,
              notes: `Order #${newOrder.orderNumber}`,
            });
          }
        }

        return newOrder;
      });

      // 5. Audit log
      await logAudit(request as unknown as any, {
        action: 'order_create',
        entityType: 'order',
        entityId: result.id,
        details: {
          orderNumber: result.orderNumber,
          total: totalAmount,
          itemCount: orderData.items.length,
        },
      });

      return {
        status: 201,
        jsonBody: {
          success: true,
          orderId: result.id,
          orderNumber: result.orderNumber,
          total: totalAmount,
        },
      };

    } catch (error) {
      context.error('[createOrder] Error:', error);
      return {
        status: 500,
        jsonBody: { error: 'Failed to create order' },
      };
    }
  }, ['waiter', 'captain', 'manager', 'admin']),
});
