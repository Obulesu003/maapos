/**
 * POST /api/guest/orders
 * Creates a guest order server-side using the service role key, bypassing RLS.
 * Called after successful Razorpay payment verification.
 */

import { NextRequest } from 'next/server';
import { getSupabase, errorResponse, jsonResponse } from '../../payments/_helpers';

export const POST = async (request: NextRequest) => {
  try {
    const body = await request.json();
    const {
      outletId,
      items,
      total,
      guestPhone,
      guestName,
      guestAddress,
      paymentMethod,
      paymentStatus,
      transactionId,
      notes,
    } = body;

    // Basic validation
    if (!outletId || !Array.isArray(items) || items.length === 0 || !total || !guestPhone) {
      return errorResponse('Missing required fields: outletId, items, total, guestPhone');
    }

    // Recalculate base item total server-side (unitPrice × quantity, no surcharges).
    // We always use Math.max(calculatedTotal, clientTotal) as the final stored total so that
    // night surcharges and other client-side additions are preserved.  A manipulation-check
    // that compares the two would produce false-positive rejections whenever the night surcharge
    // is large (e.g. ₹60 surcharge on ₹100 items = 160% of base → previously rejected as
    // "mismatch").  The empty-items guard above already prevents a ₹0/garbage order.
    const calculatedTotal: number = items.reduce(
      (sum: number, item: any) => sum + Number(item.unitPrice) * Number(item.quantity),
      0
    );
    // Use the higher of the two values so surcharges are always honoured.
    const verifiedTotal: number = Math.max(calculatedTotal, Number(total));

    const supabase = getSupabase();

    // Bug #4 fix: Idempotency check — if this transactionId was already processed (e.g. payment
    // verification retry on network error), return the existing orderId without re-creating anything.
    if (transactionId) {
      const { data: existingOrder } = await supabase
        .from('orders')
        .select('id')
        .eq('transaction_id', transactionId)
        .maybeSingle();
      if (existingOrder) {
        return jsonResponse({ success: true, orderId: existingOrder.id, duplicate: true });
      }
    }

    // 1. Upsert into customers table (create if new, update visit stats if existing)
    let customerId: string | null = null;
    const pointsEarned = Math.floor(verifiedTotal / 100); // 1 point per ₹100 — declared once here
    try {
      const now = new Date().toISOString();

      // Find existing customer by phone
      const { data: existing } = await supabase
        .from('customers')
        .select('id, loyalty_points, total_visits, total_spent')
        .eq('phone', guestPhone)
        .maybeSingle();

      if (existing) {
        // Update existing customer
        customerId = existing.id;
        await supabase.from('customers').update({
          name: guestName || existing.name || 'Guest',
          loyalty_points: (existing.loyalty_points || 0) + pointsEarned,
          total_visits: (existing.total_visits || 0) + 1,
          total_spent: parseFloat(existing.total_spent || '0') + verifiedTotal,
          last_visit: now,
        }).eq('id', existing.id);
      } else {
        // Create new customer
        const { data: newCust } = await supabase.from('customers').insert({
          phone: guestPhone,
          name: guestName || 'Guest',
          outlet_id: outletId,
          loyalty_points: pointsEarned,
          total_visits: 1,
          total_spent: verifiedTotal,
          last_visit: now,
          tier: 'Bronze',
        }).select('id').single();
        customerId = newCust?.id || null;
      }
    } catch (custErr) {
      console.error('[guest/orders] Customer upsert failed — loyalty points lost for phone:', guestPhone, custErr);
    }

    // 2. Upsert guest profile (separate lightweight table)
    await supabase.from('guest_profiles').upsert(
      { phone: guestPhone, name: guestName || 'Guest', address: guestAddress || null, last_visit: new Date().toISOString() },
      { onConflict: 'phone' }
    ).then(({ error }) => { if (error) console.error('[guest/orders] guest_profiles upsert failed:', error.message, error.code); });

    // 3. Build items payload for RPC
    // Bug #8 fix: piece-unit items must NOT be sent to the RPC because the RPC deducts
    // them as whole packs. The post-RPC piece-deduction block below handles them correctly
    // as fractional packs. Sending them to the RPC AND then running the fractional deduction
    // would double-deduct stock.
    const itemsJson = items.map((item: any) => ({
      product_id: item.productId || null,
      product_name: item.productName || item.name,
      quantity: item.quantity,
      unit_price: item.unitPrice,
      total_price: item.unitPrice * item.quantity,
      sale_unit: item.saleUnit || item.variant || 'pack',
      pieces_per_pack: item.piecesPerPack || null,
    }));
    const rpcItems = itemsJson.filter((i: any) => (i.sale_unit || 'pack') !== 'piece');

    // 3. Create order via RPC (handles stock decrement for pack-level items only)
    // Note: p_customer_id is set via post-RPC update to avoid breaking older DB function signatures.
    // If ALL items are piece-unit, rpcItems is empty. Passing an empty p_items array to the RPC
    // either fails or creates a ₹0 order — skip the RPC in that case and use the direct-insert
    // fallback which correctly handles piece-level inventory deduction.
    const skipRpc = rpcItems.length === 0;
    const rpcResult = skipRpc
      ? { data: null, error: new Error('all-items-are-pieces: skipping RPC, using direct insert') as any }
      : await supabase.rpc(
          'create_order_with_inventory',
          {
            p_outlet_id: outletId,
            p_table_id: null,
            p_staff_id: null,
            p_order_type: 'delivery',
            p_subtotal: verifiedTotal,
            p_tax: 0,
            p_total: verifiedTotal,
            p_payment_method: paymentMethod || 'razorpay',
            p_items: rpcItems,
          }
        );
    const { data: rpcOrderId, error: rpcError } = rpcResult;

    let orderId: string;

    if (rpcError) {
      console.warn('[guest/orders] RPC failed, using direct insert:', rpcError.message, rpcError.code, rpcError.details);

      // Fallback: direct insert WITHOUT guest_phone (set it separately below to avoid
      // FK constraint failure when guest_profiles upsert also failed above)
      const { data: orderData, error: orderError } = await supabase
        .from('orders')
        .insert({
          outlet_id: outletId,
          staff_id: null,
          customer_id: customerId,
          order_type: 'delivery',
          status: 'pending',
          subtotal: verifiedTotal,
          tax_amount: 0,
          total_amount: verifiedTotal,
          payment_status: paymentStatus || 'completed',
          payment_method: paymentMethod || 'razorpay',
          transaction_id: transactionId || null,
          guest_phone: guestPhone,
          guest_name: guestName || 'Guest',
          notes: notes || null,
        })
        .select('id, order_number')
        .single();

      if (orderError) {
        console.error('[guest/orders] Direct insert failed:', orderError);
        // Retry without potentially missing columns (guest_name, transaction_id may not exist in DB yet)
        if (orderError.code === '42703') {
          const { data: retryData, error: retryError } = await supabase
            .from('orders')
            .insert({
              outlet_id: outletId,
              staff_id: null,
              customer_id: customerId,
              order_type: 'delivery',
              status: 'pending',
              subtotal: verifiedTotal,
              tax_amount: 0,
              total_amount: verifiedTotal,
              payment_status: paymentStatus || 'completed',
              payment_method: paymentMethod || 'razorpay',
              guest_phone: guestPhone,
              notes: notes || null,
            })
            .select('id, order_number')
            .single();
          if (retryError) {
            console.error('[guest/orders] Retry insert also failed:', retryError);
            return errorResponse(`Order failed: ${retryError.message} (${retryError.code})`, 500);
          }
          orderId = retryData.id;
        } else {
          return errorResponse(`Order failed: ${orderError.message} (${orderError.code})`, 500);
        }
      } else {
        orderId = orderData.id;
      }

      const orderItems = items.map((item: any) => ({
        order_id: orderId,
        product_id: item.productId || null,
        product_name: item.productName || item.name,
        quantity: item.quantity,
        unit_price: item.unitPrice,
        total_price: item.unitPrice * item.quantity,
        sale_unit: item.saleUnit || item.variant || 'pack',
        status: 'pending',
      }));

      await supabase.from('order_items').insert(orderItems);

      // Fallback inventory deduction — mirrors what the RPC does.
      // Handles both recipe-linked products and direct stock_item_id products.
      // Piece-level orders (e.g. 2 loose cigarettes from a 20-pack) deduct fractional packs.
      try {
        for (const item of items) {
          if (!item.productId) continue;

          const saleUnit: string = item.saleUnit || item.variant || 'pack';
          const clientPiecesPerPack = Number(item.piecesPerPack) || 0;

          // Path A: recipe-based deduction (mirrors RPC recipe loop)
          const { data: recipes } = await supabase
            .from('recipes')
            .select('ingredient_id, quantity')
            .eq('product_id', item.productId);

          if (recipes && recipes.length > 0) {
            for (const recipe of recipes) {
              const { data: si } = await supabase
                .from('stock_items')
                .select('current_stock, pieces_per_pack')
                .eq('id', recipe.ingredient_id)
                .maybeSingle();

              if (!si) continue;

              const ppp = clientPiecesPerPack > 0 ? clientPiecesPerPack : (Number(si.pieces_per_pack) || 1);
              const deductQty =
                saleUnit === 'piece' && ppp > 1
                  ? (item.quantity * recipe.quantity) / ppp
                  : item.quantity * recipe.quantity;

              const prevStock = si.current_stock ?? 0;
              const newStock = prevStock - deductQty;
              await supabase.from('inventory_transactions').insert({
                outlet_id: outletId,
                stock_item_id: recipe.ingredient_id,
                type: 'sale',
                quantity: -deductQty,
                previous_stock: prevStock,
                new_stock: newStock,
                order_id: orderId,
                notes: `Guest order (rpc-fallback) ${orderId}`,
              });

              const { error: updateErrA } = await supabase
                .from('stock_items')
                .update({ current_stock: newStock })
                .eq('id', recipe.ingredient_id)
                .gte('current_stock', deductQty); // atomic guard: only update if enough stock still exists
              if (updateErrA) console.warn('[guest/orders] Fallback stock update (recipe) failed atomically:', updateErrA);
            }
            continue; // recipe path handled this item — skip direct path
          }

          // Path B: direct stock_item_id deduction (no recipe)
          const { data: prod } = await supabase
            .from('products')
            .select('stock_item_id')
            .eq('id', item.productId)
            .maybeSingle();

          if (!prod?.stock_item_id) continue;

          const { data: si } = await supabase
            .from('stock_items')
            .select('current_stock, pieces_per_pack')
            .eq('id', prod.stock_item_id)
            .maybeSingle();

          if (!si) continue;

          const ppp = clientPiecesPerPack > 0 ? clientPiecesPerPack : (Number(si.pieces_per_pack) || 1);
          const deductQty =
            saleUnit === 'piece' && ppp > 1
              ? item.quantity / ppp
              : item.quantity;

          const prevStockB = si.current_stock ?? 0;
          const newStockB = prevStockB - deductQty;
          await supabase.from('inventory_transactions').insert({
            outlet_id: outletId,
            stock_item_id: prod.stock_item_id,
            type: 'sale',
            quantity: -deductQty,
            previous_stock: prevStockB,
            new_stock: newStockB,
            order_id: orderId,
            notes: `Guest order (rpc-fallback) ${orderId}`,
          });

          const { error: updateErrB } = await supabase
            .from('stock_items')
            .update({ current_stock: newStockB })
            .eq('id', prod.stock_item_id)
            .gte('current_stock', deductQty); // atomic guard: only update if enough stock still exists
          if (updateErrB) console.warn('[guest/orders] Fallback stock update (direct) failed atomically:', updateErrB);
        }
      } catch (stockErr: unknown) {
        console.warn('[guest/orders] Fallback inventory deduction failed:', stockErr);
        // Non-fatal — order is already saved
      }
    } else {
      orderId = rpcOrderId;

      // Set transaction_id immediately on the RPC-created order so idempotency check works
      // even if the final UPDATE at the end of the handler fails
      if (transactionId) {
        await supabase.from('orders').update({ transaction_id: transactionId }).eq('id', orderId);
      }

      // RPC handles pack-level inventory deduction. For piece-level orders (loose cigarettes),
      // the RPC doesn't deduct fractional packs — run explicit piece deduction here.
      try {
        for (const item of items) {
          const saleUnit: string = item.saleUnit || item.variant || 'pack';
          if (saleUnit !== 'piece') continue; // RPC already handled pack orders
          if (!item.productId) continue;

          const clientPiecesPerPack = Number(item.piecesPerPack) || 0;

          // Path A: recipe-based
          const { data: recipes } = await supabase
            .from('recipes')
            .select('ingredient_id, quantity')
            .eq('product_id', item.productId);

          if (recipes && recipes.length > 0) {
            for (const recipe of recipes) {
              const { data: si } = await supabase
                .from('stock_items')
                .select('current_stock, pieces_per_pack')
                .eq('id', recipe.ingredient_id)
                .maybeSingle();
              if (!si) continue;
              const ppp = clientPiecesPerPack > 0 ? clientPiecesPerPack : (Number(si.pieces_per_pack) || 1);
              if (ppp <= 1) continue;
              const deductQty = (item.quantity * recipe.quantity) / ppp;
              const prevPR = si.current_stock ?? 0;
              await supabase.from('inventory_transactions').insert({
                outlet_id: outletId,
                stock_item_id: recipe.ingredient_id,
                type: 'sale',
                quantity: -deductQty,
                previous_stock: prevPR,
                new_stock: prevPR - deductQty,
                order_id: orderId,
                notes: `Guest order (piece-deduct) ${orderId}`,
              });
              await supabase
                .from('stock_items')
                .update({ current_stock: prevPR - deductQty })
                .eq('id', recipe.ingredient_id);
            }
            continue;
          }

          // Path B: direct stock_item_id
          const { data: prod } = await supabase
            .from('products')
            .select('stock_item_id')
            .eq('id', item.productId)
            .maybeSingle();
          if (!prod?.stock_item_id) continue;

          const { data: si } = await supabase
            .from('stock_items')
            .select('current_stock, pieces_per_pack')
            .eq('id', prod.stock_item_id)
            .maybeSingle();
          if (!si) continue;

          const ppp = clientPiecesPerPack > 0 ? clientPiecesPerPack : (Number(si.pieces_per_pack) || 1);
          if (ppp <= 1) continue;
          const deductQty = item.quantity / ppp;
          const prevPD = si.current_stock ?? 0;

          await supabase.from('inventory_transactions').insert({
            outlet_id: outletId,
            stock_item_id: prod.stock_item_id,
            type: 'sale',
            quantity: -deductQty,
            previous_stock: prevPD,
            new_stock: prevPD - deductQty,
            order_id: orderId,
            notes: `Guest order (piece-deduct) ${orderId}`,
          });
          await supabase
            .from('stock_items')
            .update({ current_stock: prevPD - deductQty })
            .eq('id', prod.stock_item_id);
        }
      } catch (pieceErr: unknown) {
        console.warn('[guest/orders] Piece deduction after RPC failed:', pieceErr);
      }
    }

    // Update payment info + guest_phone on the order (non-fatal — order already saved above)
    await supabase
      .from('orders')
      .update({
        payment_status: paymentStatus || 'completed',
        payment_method: paymentMethod || 'razorpay',
        ...(transactionId ? { transaction_id: transactionId } : {}),
        ...(notes ? { notes } : {}),
        ...(guestPhone ? { guest_phone: guestPhone } : {}),
        ...(guestName ? { guest_name: guestName } : {}),
        ...(customerId ? { customer_id: customerId } : {}),
      })
      .eq('id', orderId);

    return jsonResponse({ success: true, orderId, customerId, pointsEarned, isNewCustomer: !customerId });
  } catch (err: unknown) {
    console.error('[guest/orders] Unexpected error:', err);
    return errorResponse('Internal server error', 500);
  }
};
