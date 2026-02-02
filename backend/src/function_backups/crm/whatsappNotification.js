/**
 * WhatsApp Notification Service using Gupshup/Twilio
 * Sends receipt, order status, and promotional messages
 */

const GUPSHUP_API_KEY = process.env.GUPSHUP_API_KEY;
const GUPSHUP_SOURCE = process.env.GUPSHUP_SOURCE_NUMBER;

// Template IDs registered with WhatsApp
const TEMPLATES = {
  RECEIPT: 'order_receipt_v1',
  ORDER_READY: 'order_ready_v1',
  WELCOME: 'customer_welcome_v1',
  PROMO: 'promotional_v1',
};

/**
 * Send order receipt via WhatsApp
 */
async function sendOrderReceipt(phone, orderData) {
  const { orderId, items, totalAmount, restaurantName, pointsEarned } = orderData;
  
  const itemsList = items.map(i => `${i.qty}x ${i.name}`).join(', ');
  
  const payload = {
    channel: 'whatsapp',
    source: GUPSHUP_SOURCE,
    destination: `91${phone}`,
    template: JSON.stringify({
      id: TEMPLATES.RECEIPT,
      params: [
        restaurantName,
        orderId,
        itemsList,
        totalAmount.toFixed(2),
        pointsEarned.toString(),
      ],
    }),
  };

  return sendMessage(payload);
}

/**
 * Send "Order Ready" notification
 */
async function sendOrderReady(phone, orderData) {
  const payload = {
    channel: 'whatsapp',
    source: GUPSHUP_SOURCE,
    destination: `91${phone}`,
    template: JSON.stringify({
      id: TEMPLATES.ORDER_READY,
      params: [
        orderData.customerName,
        orderData.orderId,
      ],
    }),
  };

  return sendMessage(payload);
}

/**
 * Send welcome message to new customer
 */
async function sendWelcomeMessage(phone, customerName) {
  const payload = {
    channel: 'whatsapp',
    source: GUPSHUP_SOURCE,
    destination: `91${phone}`,
    template: JSON.stringify({
      id: TEMPLATES.WELCOME,
      params: [customerName],
    }),
  };

  return sendMessage(payload);
}

/**
 * Core message sender
 */
async function sendMessage(payload) {
  try {
    // In real app: Use fetch/axios to call Gupshup API
    // const response = await fetch('https://api.gupshup.io/sm/api/v1/template/msg', {
    //   method: 'POST',
    //   headers: {
    //     'Content-Type': 'application/x-www-form-urlencoded',
    //     'apikey': GUPSHUP_API_KEY,
    //   },
    //   body: new URLSearchParams(payload),
    // });

    console.log('[WHATSAPP] Sending message to:', payload.destination);
    console.log('[WHATSAPP] Template:', payload.template);
    
    return { success: true, messageId: `msg_${Date.now()}` };
  } catch (error) {
    console.error('[WHATSAPP] Send failed:', error);
    return { success: false, error: error.message };
  }
}

// Azure Function Export
module.exports = async function (context, req) {
  const { action, phone, data } = req.body;

  let result;
  switch (action) {
    case 'receipt':
      result = await sendOrderReceipt(phone, data);
      break;
    case 'order_ready':
      result = await sendOrderReady(phone, data);
      break;
    case 'welcome':
      result = await sendWelcomeMessage(phone, data.customerName);
      break;
    default:
      result = { success: false, error: 'Unknown action' };
  }

  context.res = {
    status: result.success ? 200 : 400,
    body: result,
  };
};

// Export for testing
module.exports.sendOrderReceipt = sendOrderReceipt;
module.exports.sendOrderReady = sendOrderReady;
module.exports.sendWelcomeMessage = sendWelcomeMessage;
