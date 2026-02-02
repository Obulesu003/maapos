/**
 * Enhanced Zomato Webhook Handler
 * Azure Function to receive order notifications from Zomato
 */

const { ZomatoClient } = require('../../integrations/zomato/zomatoClient');

// Initialize client
const zomatoClient = new ZomatoClient(
  process.env.ZOMATO_API_KEY,
  process.env.ZOMATO_RESTAURANT_ID
);

/**
 * Main webhook handler for Zomato events.
 */
module.exports = async function (context, req) {
  context.log('[ZOMATO] Webhook received');

  // Verify signature
  const signature = req.headers['x-zomato-signature'];
  const rawBody = JSON.stringify(req.body);
  
  if (!ZomatoClient.verifyWebhookSignature(rawBody, signature, process.env.ZOMATO_WEBHOOK_SECRET)) {
    context.log.error('[ZOMATO] Invalid webhook signature');
    return { status: 401, body: { error: 'Invalid signature' } };
  }

  const { event_type, payload, timestamp } = req.body;
  context.log(`[ZOMATO] Event: ${event_type}, Order: ${payload?.order_id}`);

  try {
    switch (event_type) {
      case 'ORDER_PLACED':
        await handleNewOrder(context, payload);
        break;

      case 'ORDER_CANCELLED':
        await handleOrderCancelled(context, payload);
        break;

      case 'RIDER_ASSIGNED':
        await handleRiderAssigned(context, payload);
        break;

      case 'RIDER_ARRIVED':
        await handleRiderArrived(context, payload);
        break;

      case 'ORDER_PICKED_UP':
        await handleOrderPickedUp(context, payload);
        break;

      default:
        context.log.warn(`[ZOMATO] Unknown event type: ${event_type}`);
    }

    return { status: 200, body: { success: true, event: event_type } };

  } catch (error) {
    context.log.error(`[ZOMATO] Error processing webhook: ${error.message}`);
    return { status: 500, body: { error: error.message } };
  }
};

/**
 * Handle new order from Zomato.
 */
async function handleNewOrder(context, payload) {
  const order = transformZomatoOrder(payload);
  context.log(`[ZOMATO] New order: ${order.id}, Items: ${order.items.length}, Total: ₹${order.total}`);

  // Check auto-accept setting
  const autoAccept = process.env.ZOMATO_AUTO_ACCEPT === 'true';
  
  if (autoAccept) {
    // Check item availability before auto-accepting
    const unavailableItems = await checkItemAvailability(order.items);
    
    if (unavailableItems.length > 0) {
      context.log(`[ZOMATO] Rejecting order - items unavailable: ${unavailableItems.join(', ')}`);
      await zomatoClient.rejectOrder(order.id, 'OUT_OF_STOCK');
      return;
    }

    await zomatoClient.acceptOrder(order.id, 20);
    context.log(`[ZOMATO] Order auto-accepted: ${order.id}`);
  }

  // Store order in database
  await storeAggregatorOrder('zomato', order);

  // Send push notification to POS app
  await sendPushNotification({
    type: 'NEW_AGGREGATOR_ORDER',
    platform: 'zomato',
    orderId: order.id,
    title: 'New Zomato Order!',
    body: `${order.items.length} items - ₹${order.total}`,
  });
}

/**
 * Handle order cancellation.
 */
async function handleOrderCancelled(context, payload) {
  const { order_id, cancellation_reason, cancelled_by } = payload;
  context.log(`[ZOMATO] Order cancelled: ${order_id}, By: ${cancelled_by}, Reason: ${cancellation_reason}`);

  await updateOrderStatus('zomato', order_id, 'cancelled', {
    cancellation_reason,
    cancelled_by,
  });

  await sendPushNotification({
    type: 'ORDER_CANCELLED',
    platform: 'zomato',
    orderId: order_id,
    title: 'Zomato Order Cancelled',
    body: cancellation_reason,
  });
}

/**
 * Handle rider assignment.
 */
async function handleRiderAssigned(context, payload) {
  const { order_id, rider } = payload;
  context.log(`[ZOMATO] Rider assigned: ${rider.name} for order ${order_id}`);

  await updateOrderMeta('zomato', order_id, {
    rider_name: rider.name,
    rider_phone: rider.phone,
    rider_photo: rider.photo_url,
    vehicle_number: rider.vehicle_number,
    eta_minutes: rider.eta_minutes,
  });
}

/**
 * Handle rider arrival at restaurant.
 */
async function handleRiderArrived(context, payload) {
  const { order_id } = payload;
  context.log(`[ZOMATO] Rider arrived for order ${order_id}`);

  await sendPushNotification({
    type: 'RIDER_ARRIVED',
    platform: 'zomato',
    orderId: order_id,
    title: 'Rider Waiting!',
    body: 'Zomato rider has arrived for pickup',
  });
}

/**
 * Handle order picked up by rider.
 */
async function handleOrderPickedUp(context, payload) {
  const { order_id } = payload;
  context.log(`[ZOMATO] Order picked up: ${order_id}`);

  await updateOrderStatus('zomato', order_id, 'dispatched');
}

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Transform Zomato order to internal format.
 */
function transformZomatoOrder(zomatoOrder) {
  return {
    id: zomatoOrder.order_id,
    externalId: zomatoOrder.order_id,
    platform: 'zomato',
    customer: {
      name: zomatoOrder.customer.name,
      phone: zomatoOrder.customer.phone,
      address: zomatoOrder.delivery_address.full_address,
    },
    items: zomatoOrder.items.map(item => ({
      id: item.item_id,
      name: item.name,
      quantity: item.quantity,
      price: item.price / 100, // Convert from paise
      modifiers: item.variants || [],
      specialInstructions: item.special_instructions,
    })),
    subtotal: zomatoOrder.subtotal / 100,
    tax: zomatoOrder.taxes / 100,
    packagingCharge: zomatoOrder.packaging_charge / 100,
    discount: zomatoOrder.discount / 100,
    total: zomatoOrder.total / 100,
    paymentMethod: zomatoOrder.payment_method,
    isPrepaid: zomatoOrder.is_prepaid,
    placedAt: new Date(zomatoOrder.created_at),
    promisedDeliveryTime: new Date(zomatoOrder.promised_time),
    status: 'new',
  };
}

// Placeholder functions - implement with your database/service
async function storeAggregatorOrder(platform, order) {
  // Store in Azure SQL / Cosmos DB
  console.log(`[DB] Storing ${platform} order: ${order.id}`);
}

async function updateOrderStatus(platform, orderId, status, meta = {}) {
  console.log(`[DB] Updating ${platform} order ${orderId} to ${status}`);
}

async function updateOrderMeta(platform, orderId, meta) {
  console.log(`[DB] Updating ${platform} order ${orderId} meta`);
}

async function checkItemAvailability(items) {
  // Check against local inventory
  return []; // Return array of unavailable item names
}

async function sendPushNotification(notification) {
  // Send via Firebase/OneSignal/etc
  console.log(`[PUSH] ${notification.title}: ${notification.body}`);
}
