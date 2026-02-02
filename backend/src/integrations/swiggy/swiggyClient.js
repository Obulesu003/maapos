/**
 * Swiggy Restaurant Partner API Integration
 * API Documentation: https://developer.swiggy.com/docs
 * 
 * Required Environment Variables:
 * - SWIGGY_API_KEY: API key from Swiggy Partner Portal
 * - SWIGGY_RESTAURANT_ID: Restaurant ID from Swiggy
 * - SWIGGY_WEBHOOK_SECRET: Secret for webhook signature verification
 */

const crypto = require('crypto');

class SwiggyClient {
  constructor(apiKey, restaurantId) {
    this.apiKey = apiKey;
    this.restaurantId = restaurantId;
    this.baseUrl = 'https://partner-api.swiggy.com/v1';
  }

  /**
   * Make authenticated API request to Swiggy.
   */
  async request(method, endpoint, data = null) {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      'X-Api-Key': this.apiKey,
      'X-Restaurant-Id': this.restaurantId,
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
      throw new Error(`Swiggy API Error: ${responseData.error || response.statusText}`);
    }

    return responseData;
  }

  // ============================================
  // ORDER MANAGEMENT
  // ============================================

  /**
   * Get order details from Swiggy.
   */
  async getOrder(orderId) {
    return await this.request('GET', `/orders/${orderId}`);
  }

  /**
   * Confirm/Accept incoming order.
   * @param {string} orderId - Swiggy order ID
   * @param {number} prepTime - Preparation time in minutes
   */
  async confirmOrder(orderId, prepTime = 15) {
    return await this.request('POST', `/orders/${orderId}/confirm`, {
      prep_time_mins: prepTime,
    });
  }

  /**
   * Cancel/Reject order with reason.
   * @param {string} orderId - Swiggy order ID
   * @param {string} reasonCode - Cancellation reason
   * @param {string} reasonText - Optional detailed reason
   */
  async cancelOrder(orderId, reasonCode, reasonText = '') {
    const validReasons = [
      'ITEM_OUT_OF_STOCK',
      'RESTAURANT_CLOSED',
      'RESTAURANT_BUSY',
      'CUSTOMER_REQUEST',
      'DUPLICATE_ORDER',
      'SYSTEM_ERROR',
    ];

    if (!validReasons.includes(reasonCode)) {
      throw new Error(`Invalid cancellation reason: ${reasonCode}`);
    }

    return await this.request('POST', `/orders/${orderId}/cancel`, {
      reason_code: reasonCode,
      reason_text: reasonText,
    });
  }

  /**
   * Mark order as food ready.
   * @param {string} orderId - Swiggy order ID
   */
  async markFoodReady(orderId) {
    return await this.request('POST', `/orders/${orderId}/food-ready`);
  }

  /**
   * Mark order as dispatched (handed to rider).
   * @param {string} orderId - Swiggy order ID
   */
  async markDispatched(orderId) {
    return await this.request('POST', `/orders/${orderId}/dispatch`);
  }

  /**
   * Get delivery partner details.
   * @param {string} orderId - Swiggy order ID
   */
  async getDeliveryPartner(orderId) {
    return await this.request('GET', `/orders/${orderId}/delivery-partner`);
  }

  /**
   * Get active orders for restaurant.
   */
  async getActiveOrders() {
    return await this.request('GET', `/orders/active`);
  }

  // ============================================
  // MENU MANAGEMENT
  // ============================================

  /**
   * Get current menu catalog.
   */
  async getMenu() {
    return await this.request('GET', `/catalog`);
  }

  /**
   * Toggle item availability.
   * @param {string} itemId - Catalog item ID
   * @param {boolean} inStock - Stock status
   */
  async toggleItemStock(itemId, inStock) {
    return await this.request('PATCH', `/catalog/items/${itemId}/stock`, {
      in_stock: inStock,
    });
  }

  /**
   * Bulk toggle stock for multiple items.
   * @param {Array} updates - Array of {item_id, in_stock}
   */
  async bulkToggleStock(updates) {
    return await this.request('POST', `/catalog/bulk-stock-update`, {
      updates,
    });
  }

  /**
   * Update item pricing.
   * @param {string} itemId - Catalog item ID
   * @param {number} price - Price in rupees
   */
  async updatePrice(itemId, price) {
    return await this.request('PATCH', `/catalog/items/${itemId}`, {
      price,
    });
  }

  /**
   * Add new menu item.
   * @param {Object} item - Item details
   */
  async addMenuItem(item) {
    return await this.request('POST', `/catalog/items`, item);
  }

  /**
   * Sync complete catalog.
   * @param {Object} catalog - Full catalog structure
   */
  async syncCatalog(catalog) {
    return await this.request('PUT', `/catalog`, catalog);
  }

  // ============================================
  // RESTAURANT OPERATIONS
  // ============================================

  /**
   * Set restaurant open/close status.
   * @param {boolean} open - Open status
   * @param {string} closeReason - Reason if closing
   */
  async setOpenStatus(open, closeReason = null) {
    return await this.request('PATCH', `/outlet/status`, {
      is_open: open,
      close_reason: closeReason,
    });
  }

  /**
   * Get restaurant operational status.
   */
  async getOperationalStatus() {
    return await this.request('GET', `/outlet/status`);
  }

  /**
   * Update restaurant info.
   * @param {Object} info - Restaurant info updates
   */
  async updateRestaurantInfo(info) {
    return await this.request('PATCH', `/outlet`, info);
  }

  /**
   * Set daily opening hours.
   * @param {Array} schedule - Array of {day, open_time, close_time}
   */
  async setSchedule(schedule) {
    return await this.request('PUT', `/outlet/schedule`, { schedule });
  }

  // ============================================
  // REPORTS & ANALYTICS
  // ============================================

  /**
   * Get order history for date range.
   * @param {string} startDate - YYYY-MM-DD
   * @param {string} endDate - YYYY-MM-DD
   */
  async getOrderHistory(startDate, endDate) {
    return await this.request('GET', `/reports/orders?start_date=${startDate}&end_date=${endDate}`);
  }

  /**
   * Get revenue summary.
   * @param {string} period - 'daily', 'weekly', 'monthly'
   */
  async getRevenueSummary(period = 'daily') {
    return await this.request('GET', `/reports/revenue?period=${period}`);
  }

  // ============================================
  // WEBHOOK SIGNATURE VERIFICATION
  // ============================================

  /**
   * Verify Swiggy webhook signature.
   * @param {string} payload - Raw request body
   * @param {string} signature - X-Swiggy-Signature header
   * @param {string} secret - Webhook secret
   */
  static verifyWebhookSignature(payload, signature, secret) {
    const expectedSignature = crypto
      .createHmac('sha512', secret)
      .update(payload)
      .digest('hex');
    
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  }
}

module.exports = { SwiggyClient };
