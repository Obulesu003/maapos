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

    const supabase = getSupabase();

    // 1. Upsert guest profile
    const { error: profileError } = await supabase
      .from('guest_profiles')
      .upsert(
        {
          phone: guestPhone,
          name: guestName || 'Guest',
          address: guestAddress || null,
          last_visit: new Date().toISOString(),
        },
        { onConflict: 'phone' }
      );

    if (profileError) {
      console.error('[guest/orders] Profile upsert failed:', profileError);
      // Non-fatal — proceed without profile if it fails
    }

    // 2. Build items payload for RPC
    const itemsJson = items.map((item: any) => ({
      product_id: item.productId || null,
      product_name: item.productName || item.name,
      quantity: item.quantity,
      unit_price: item.unitPrice,
      total_price: item.unitPrice * item.quantity,
      sale_unit: item.saleUnit || item.variant || 'pack',
      // Pass pieces_per_pack so the RPC can correctly calculate piece-level deductions
      // (e.g. ordering 5 loose cigarettes from a 20-pack deducts 5/20 = 0.25 packs)
      pieces_per_pack: item.piecesPerPack || null,
    }));

    // 3. Create order via RPC (handles stock decrement)
    const { data: rpcOrderId, error: rpcError } = await supabase.rpc(
      'create_order_with_inventory',
      {
        p_outlet_id: outletId,
        p_table_id: null,
        p_staff_id: null,
        p_order_type: 'delivery',
        p_subtotal: total,
        p_tax: 0,
        p_total: total,
        p_payment_method: paymentMethod || 'razorpay',
        p_items: itemsJson,
        p_customer_id: null,
      }
    );

    let orderId: string;

    if (rpcError) {
      console.warn('[guest/orders] RPC failed, using direct insert:', rpcError.message);

      // Fallback: direct insert WITHOUT guest_phone (set it separately below to avoid
      // FK constraint failure when guest_profiles upsert also failed above)
      const { data: orderData, error: orderError } = await supabase
        .from('orders')
        .insert({
          outlet_id: outletId,
          staff_id: null,
          order_type: 'delivery',
          status: 'pending',
          subtotal: total,
          tax_amount: 0,
          total_amount: total,
          payment_status: paymentStatus || 'completed',
          payment_method: paymentMethod || 'razorpay',
          notes: notes || null,
        })
        .select('id, order_number')
        .single();

      if (orderError) {
        console.error('[guest/orders] Direct insert failed:', orderError);
        return errorResponse('Failed to create order', 500);
      }

      orderId = orderData.id;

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
    } else {
      orderId = rpcOrderId;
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
      })
      .eq('id', orderId);

    return jsonResponse({ success: true, orderId });
  } catch (err: unknown) {
    console.error('[guest/orders] Unexpected error:', err);
    return errorResponse('Internal server error', 500);
  }
};
