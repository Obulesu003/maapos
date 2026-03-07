/**
 * POST /api/guest/whatsapp-notify
 * Sends an order notification to the restaurant via AiSensy WhatsApp Business API.
 * Runs server-side so the API key is never exposed to the browser.
 */

import { NextRequest } from 'next/server';
import { errorResponse, jsonResponse } from '../../payments/_helpers';

const AISENSY_URL = 'https://backend.aisensy.com/campaign/t1/api/v2';

export const POST = async (request: NextRequest) => {
  try {
    const apiKey = process.env.AISENSY_API_KEY;
    const campaignName = process.env.AISENSY_CAMPAIGN_NAME || 'order_notification';
    const restaurantPhone = process.env.NEXT_PUBLIC_RESTAURANT_WHATSAPP;

    if (!apiKey) {
      console.error('[whatsapp-notify] AISENSY_API_KEY not set');
      return errorResponse('WhatsApp notification not configured', 500);
    }
    if (!restaurantPhone) {
      console.error('[whatsapp-notify] NEXT_PUBLIC_RESTAURANT_WHATSAPP not set');
      return errorResponse('Restaurant phone not configured', 500);
    }

    const body = await request.json();
    const { customerName, customerPhone, items, total, notes, orderId } = body;

    if (!customerName || !customerPhone || !Array.isArray(items) || !total) {
      return errorResponse('Missing required fields');
    }

    // Format items into a readable string
    const itemsList = items
      .map((i: { name: string; quantity: number; price: number }) =>
        `${i.quantity}x ${i.name} (₹${i.price * i.quantity})`
      )
      .join('\n');

    // Template parameters (match your AiSensy template variable order)
    // {{1}} = Order ID
    // {{2}} = Customer name
    // {{3}} = Customer phone
    // {{4}} = Items list
    // {{5}} = Total
    // {{6}} = Notes / table number
    const templateParams = [
      orderId || `#${Date.now().toString().slice(-6)}`,
      customerName,
      customerPhone,
      itemsList,
      `₹${total}`,
      notes || 'None',
    ];

    const payload = {
      apiKey,
      campaignName,
      destination: restaurantPhone,
      userName: customerName,
      source: 'Guest Menu',
      media: {},
      templateParams,
      tags: ['guest-order'],
      attributes: {},
    };

    const res = await fetch(AISENSY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      console.error('[whatsapp-notify] AiSensy error:', data);
      return errorResponse(`AiSensy API error: ${data?.message || res.statusText}`, 502);
    }

    console.log('[whatsapp-notify] Sent successfully:', data);
    return jsonResponse({ success: true });
  } catch (err: unknown) {
    console.error('[whatsapp-notify] Unexpected error:', err);
    return errorResponse('Internal server error', 500);
  }
};
