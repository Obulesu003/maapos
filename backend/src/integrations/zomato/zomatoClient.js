/**
 * Zomato Restaurant Partner API Integration
 * API Documentation: https://developers.zomato.com/documentation
 * 
 * Required Environment Variables:
 * - ZOMATO_API_KEY: API key from Zomato Partner Dashboard
 * - ZOMATO_RESTAURANT_ID: Restaurant ID from Zomato
 * - ZOMATO_WEBHOOK_SECRET: Secret for webhook signature verification
 */

const crypto = require('crypto');

class ZomatoClient {
  constructor(apiKey, restaurantId) {
    this.apiKey = apiKey;
    this.restaurantId = restaurantId;
    this.baseUrl = 'https://api.zomato.com/partner/v1';
  }

  /**
   * Make authenticated API request to Zomato.
   */
  async request(method, endpoint, data = null) {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.apiKey}`,
      'X-Restaurant-ID': this.restaurantId,
    };

    const options = {
      method,
      headers,
    };

    if (data && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
      options.body = JSON.stringify(data);
    }

    const response = await fetch(url, options);
    const responseData = await response.json();

    if (!response.ok) {
      throw new Error(`Zomato API Error: ${responseData.message || response.statusText}`);
    }

    return responseData;
  }

  // ============================================
  // ORDER MANAGEMENT
  // ============================================

  /**
   * Get order details from Zomato.
   */
  async getOrder(orderId) {
    return await this.request('GET', `/orders/${orderId}`);
  }

  /**
   * Accept incoming order.
   * @param {string} orderId - Zomato order ID
   * @param {number} preparationTime - Prep time in minutes (optional)
   */
  async acceptOrder(orderId, preparationTime = 20) {
    return await this.request('POST', `/orders/${orderId}/accept`, {
      preparation_time: preparationTime,
    });
  }

  /**
   * Reject incoming order with reason.
   * @param {string} orderId - Zomato order ID
   * @param {string} reason - Rejection reason code
   */
  async rejectOrder(orderId, reason) {
    const validReasons = [
      'OUT_OF_STOCK',
      'RESTAURANT_BUSY',
      'CLOSING_SOON',
      'KITCHEN_CLOSED',
      'INCORRECT_ORDER',
      'OTHER',
    ];

    if (!validReasons.includes(reason)) {
      throw new Error(`Invalid rejection reason: ${reason}`);
    }

    return await this.request('POST', `/orders/${orderId}/reject`, {
      reason_code: reason,
    });
  }

  /**
   * Mark order as ready for pickup.
   * @param {string} orderId - Zomato order ID
   */
  async markOrderReady(orderId) {
    return await this.request('POST', `/orders/${orderId}/ready`);
  }

  /**
   * Mark order as picked up by rider.
   * @param {string} orderId - Zomato order ID
   */
  async markOrderPickedUp(orderId) {
    return await this.request('POST', `/orders/${orderId}/picked_up`);
  }

  /**
   * Get rider location for order.
   * @param {string} orderId - Zomato order ID
   */
  async getRiderLocation(orderId) {
    return await this.request('GET', `/orders/${orderId}/rider`);
  }

  // ============================================
  // MENU MANAGEMENT
  // ============================================

  /**
   * Get current menu from Zomato.
   */
  async getMenu() {
    return await this.request('GET', `/menu`);
  }

  /**
   * Update menu item availability.
   * @param {string} itemId - Menu item ID
   * @param {boolean} available - Availability status
   */
  async setItemAvailability(itemId, available) {
    return await this.request('PATCH', `/menu/items/${itemId}`, {
      is_available: available,
    });
  }

  /**
   * Update menu item price.
   * @param {string} itemId - Menu item ID
   * @param {number} price - New price in paise (₹290 = 29000)
   */
  async updateItemPrice(itemId, price) {
    return await this.request('PATCH', `/menu/items/${itemId}`, {
      price: price * 100, // Convert to paise
    });
  }

  /**
   * Bulk update menu availability (for out-of-stock items).
   * @param {Array} items - Array of {item_id, is_available}
   */
  async bulkUpdateAvailability(items) {
    return await this.request('POST', `/menu/bulk-update`, {
      items,
    });
  }

  /**
   * Sync full menu to Zomato.
   * @param {Object} menu - Full menu structure
   */
  async syncMenu(menu) {
    return await this.request('PUT', `/menu`, menu);
  }

  // ============================================
  // RESTAURANT STATUS
  // ============================================

  /**
   * Set restaurant online/offline status.
   * @param {boolean} online - Online status
   * @param {string} reason - Offline reason (if going offline)
   */
  async setRestaurantStatus(online, reason = null) {
    const data = { is_accepting_orders: online };
    if (!online && reason) {
      data.offline_reason = reason;
    }
    return await this.request('PATCH', `/restaurant/status`, data);
  }

  /**
   * Get restaurant status and active orders.
   */
  async getRestaurantStatus() {
    return await this.request('GET', `/restaurant/status`);
  }

  /**
   * Update restaurant preparation time.
   * @param {number} minutes - Default prep time in minutes
   */
  async setPreparationTime(minutes) {
    return await this.request('PATCH', `/restaurant/settings`, {
      default_preparation_time: minutes,
    });
  }

  // ============================================
  // WEBHOOK SIGNATURE VERIFICATION
  // ============================================

  /**
   * Verify Zomato webhook signature.
   * @param {string} payload - Raw request body
   * @param {string} signature - X-Zomato-Signature header
   * @param {string} secret - Webhook secret
   */
  static verifyWebhookSignature(payload, signature, secret) {
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(payload)
      .digest('hex');
    
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  }
}

module.exports = { ZomatoClient };
