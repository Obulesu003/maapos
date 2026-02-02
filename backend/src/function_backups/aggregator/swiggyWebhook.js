/**
 * Enhanced Swiggy Webhook Handler
 * Azure Function to receive order notifications from Swiggy
 */

const { SwiggyClient } = require('../../integrations/swiggy/swiggyClient');

// Initialize client
const swiggyClient = new SwiggyClient(
  process.env.SWIGGY_API_KEY,
  process.env.SWIGGY_RESTAURANT_ID
);

/**
 * Main webhook handler for Swiggy events.
 */
module.exports = async function (context, req) {
  context.log('[SWIGGY] Webhook received');

  // Verify signature
  const signature = req.headers['x-swiggy-signature'];
  const rawBody = JSON.stringify(req.body);
  
  if (!SwiggyClient.verifyWebhookSignature(rawBody, signature, process.env.SWIGGY_WEBHOOK_SECRET)) {
    context.log.error('[SWIGGY] Invalid webhook signature');
    return { status: 401, body: { error: 'Invalid signature' } };
  }

  const { event, data, timestamp } = req.body;
  context.log(`[SWIGGY] Event: ${event}, Order: ${data?.order_id}`);

  try {
    switch (event) {
      case 'order.placed':
        await handleNewOrder(context, data);
        break;

      case 'order.cancelled':
        await handleOrderCancelled(context, data);
        break;

      case 'delivery_partner.assigned':
        await handleDeliveryPartnerAssigned(context, data);
        break;

      case 'delivery_partner.reached':
        await handleDeliveryPartnerReached(context, data);
        break;

      case 'order.picked_up':
        await handleOrderPickedUp(context, data);
        break;

      case 'order.delivered':
        await handleOrderDelivered(context, data);
        break;

      case 'menu.sync_required':
        await handleMenuSyncRequired(context, data);
        break;

      default:
        context.log.warn(`[SWIGGY] Unknown event: ${event}`);
    }

    return { status: 200, body: { success: true, event } };

  } catch (error) {
    context.log.error(`[SWIGGY] Error processing webhook: ${error.message}`);
    return { status: 500, body: { error: error.message } };
  }
};

/**
 * Handle new order from Swiggy.
 */
async function handleNewOrder(context, data) {
  const order = transformSwiggyOrder(data);
  context.log(`[SWIGGY] New order: ${order.id}, Items: ${order.items.length}, Total: ₹${order.total}`);

  // Check auto-accept setting
  const autoAccept = process.env.SWIGGY_AUTO_ACCEPT === 'true';
  
  if (autoAccept) {
    // Check item availability before auto-accepting
    const unavailableItems = await checkItemAvailability(order.items);
    
    if (unavailableItems.length > 0) {
      context.log(`[SWIGGY] Rejecting order - items unavailable: ${unavailableItems.join(', ')}`);
      await swiggyClient.cancelOrder(order.id, 'ITEM_OUT_OF_STOCK', 
        `Items unavailable: ${unavailableItems.join(', ')}`);
      return;
    }

    // Calculate prep time based on item count
    const prepTime = calculatePrepTime(order.items);
    await swiggyClient.confirmOrder(order.id, prepTime);
    context.log(`[SWIGGY] Order auto-confirmed: ${order.id}, Prep: ${prepTime}min`);
  }

  // Store order in database
  await storeAggregatorOrder('swiggy', order);

  // Send push notification to POS app
  await sendPushNotification({
    type: 'NEW_AGGREGATOR_ORDER',
    platform: 'swiggy',
    orderId: order.id,
    title: '🧡 New Swiggy Order!',
    body: `${order.items.length} items - ₹${order.total}`,
    priority: 'high',
  });

  // Play notification sound in KDS
  await triggerKdsNotification('swiggy', order.id);
}

/**
 * Handle order cancellation from Swiggy.
 */
async function handleOrderCancelled(context, data) {
  const { order_id, reason, cancelled_by, refund_status } = data;
  context.log(`[SWIGGY] Order cancelled: ${order_id}, By: ${cancelled_by}, Reason: ${reason}`);

  await updateOrderStatus('swiggy', order_id, 'cancelled', {
    cancellation_reason: reason,
    cancelled_by,
    refund_status,
  });

  await sendPushNotification({
    type: 'ORDER_CANCELLED',
    platform: 'swiggy',
    orderId: order_id,
    title: 'Swiggy Order Cancelled',
    body: reason,
  });
}

/**
 * Handle delivery partner assignment.
 */
async function handleDeliveryPartnerAssigned(context, data) {
  const { order_id, delivery_partner } = data;
  context.log(`[SWIGGY] Delivery partner assigned: ${delivery_partner.name} for order ${order_id}`);

  await updateOrderMeta('swiggy', order_id, {
    rider_name: delivery_partner.name,
    rider_phone: delivery_partner.phone,
    rider_photo: delivery_partner.image_url,
    vehicle_type: delivery_partner.vehicle_type,
    expected_arrival: delivery_partner.eta,
  });
}

/**
 * Handle delivery partner reached restaurant.
 */
async function handleDeliveryPartnerReached(context, data) {
  const { order_id, delivery_partner } = data;
  context.log(`[SWIGGY] Delivery partner reached for order ${order_id}`);

  await sendPushNotification({
    type: 'RIDER_ARRIVED',
    platform: 'swiggy',
    orderId: order_id,
    title: '🏃 Swiggy Rider Waiting!',
    body: `${delivery_partner.name} has arrived for order pickup`,
    priority: 'high',
  });
}

/**
 * Handle order picked up.
 */
async function handleOrderPickedUp(context, data) {
  const { order_id } = data;
  context.log(`[SWIGGY] Order picked up: ${order_id}`);

  await updateOrderStatus('swiggy', order_id, 'dispatched');
}

/**
 * Handle order delivered.
 */
async function handleOrderDelivered(context, data) {
  const { order_id, delivered_at } = data;
  context.log(`[SWIGGY] Order delivered: ${order_id}`);

  await updateOrderStatus('swiggy', order_id, 'delivered', {
    delivered_at: new Date(delivered_at),
  });
}

/**
 * Handle menu sync required event.
 */
async function handleMenuSyncRequired(context, data) {
  context.log('[SWIGGY] Menu sync required');
  
  // Trigger menu sync from master catalog
  const menu = await getMasterCatalog();
  await swiggyClient.syncCatalog(menu);
  
  context.log('[SWIGGY] Menu synced successfully');
}

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Transform Swiggy order to internal format.
 */
function transformSwiggyOrder(swiggyOrder) {
  return {
    id: swiggyOrder.order_id,
    externalId: swiggyOrder.order_id,
    platform: 'swiggy',
    customer: {
      name: swiggyOrder.customer_details?.name || 'Swiggy Customer',
      phone: swiggyOrder.customer_details?.phone,
      address: swiggyOrder.delivery_address?.full_address,
      landmark: swiggyOrder.delivery_address?.landmark,
    },
    items: swiggyOrder.order_items.map(item => ({
      id: item.external_item_id,
      name: item.name,
      quantity: item.quantity,
      price: item.final_price,
      variants: item.variants || [],
      addons: item.addons || [],
      specialInstructions: item.special_instructions,
    })),
    subtotal: swiggyOrder.order_total - swiggyOrder.taxes,
    tax: swiggyOrder.taxes,
    packagingCharge: swiggyOrder.packaging_charges || 0,
    discount: swiggyOrder.discount || 0,
    total: swiggyOrder.order_total,
    paymentMethod: swiggyOrder.payment_method,
    isPaid: swiggyOrder.is_paid,
    placedAt: new Date(swiggyOrder.order_placed_time),
    promisedTime: new Date(swiggyOrder.promised_time),
    status: 'new',
    deliveryType: swiggyOrder.delivery_mode, // 'regular' or 'express'
  };
}

/**
 * Calculate prep time based on order complexity.
 */
function calculatePrepTime(items) {
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  if (totalItems <= 2) return 12;
  if (totalItems <= 5) return 18;
  if (totalItems <= 10) return 25;
  return 35;
}

// Placeholder functions - implement with your database/service
async function storeAggregatorOrder(platform, order) {
  console.log(`[DB] Storing ${platform} order: ${order.id}`);
}

async function updateOrderStatus(platform, orderId, status, meta = {}) {
  console.log(`[DB] Updating ${platform} order ${orderId} to ${status}`);
}

async function updateOrderMeta(platform, orderId, meta) {
  console.log(`[DB] Updating ${platform} order ${orderId} meta`);
}

async function checkItemAvailability(items) {
  return []; // Return array of unavailable item names
}

async function sendPushNotification(notification) {
  console.log(`[PUSH] ${notification.title}: ${notification.body}`);
}

async function triggerKdsNotification(platform, orderId) {
  console.log(`[KDS] Notification for ${platform} order ${orderId}`);
}

async function getMasterCatalog() {
  // Return menu from centralized menu service
  return { categories: [], items: [] };
}
