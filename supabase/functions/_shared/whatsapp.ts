/**
 * WhatsApp Business API helper.
 * Supports Meta Cloud API (primary), with env-var based provider selection.
 *
 * Env vars:
 * - WHATSAPP_PROVIDER: 'meta' (default)
 * - WHATSAPP_API_KEY: API token
 * - WHATSAPP_PHONE_ID: Phone number ID for sending
 */

export interface WhatsAppMessage {
  to: string; // phone number with country code (e.g., +91XXXXXXXXXX)
  templateName: string;
  params: Record<string, string>; // template parameter substitution
}

export interface WhatsAppResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export async function sendWhatsAppMessage(
  msg: WhatsAppMessage,
): Promise<WhatsAppResult> {
  const provider = Deno.env.get("WHATSAPP_PROVIDER") || "meta";
  const apiKey = Deno.env.get("WHATSAPP_API_KEY");
  const phoneId = Deno.env.get("WHATSAPP_PHONE_ID");

  if (!apiKey || !phoneId) {
    return { success: false, error: "WhatsApp API not configured" };
  }

  if (provider === "meta") {
    return sendViaMeta(msg, apiKey, phoneId);
  }

  return { success: false, error: `Unknown provider: ${provider}` };
}

async function sendViaMeta(
  msg: WhatsAppMessage,
  apiKey: string,
  phoneId: string,
): Promise<WhatsAppResult> {
  // Meta Cloud API: POST https://graph.facebook.com/v18.0/{phoneId}/messages
  const url = `https://graph.facebook.com/v18.0/${phoneId}/messages`;

  // Build template components from params
  const components =
    Object.keys(msg.params).length > 0
      ? [
          {
            type: "body",
            parameters: Object.values(msg.params).map((value) => ({
              type: "text",
              text: value,
            })),
          },
        ]
      : [];

  const body = {
    messaging_product: "whatsapp",
    to: msg.to.replace(/[^0-9]/g, ""), // strip non-digits
    type: "template",
    template: {
      name: msg.templateName,
      language: { code: "en" },
      components,
    },
  };

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await res.json();

    if (res.ok && data.messages?.[0]?.id) {
      return { success: true, messageId: data.messages[0].id };
    }

    return {
      success: false,
      error: data.error?.message || "Unknown error",
    };
  } catch (e) {
    return { success: false, error: (e as Error).message };
  }
}

/**
 * Generate a simple text message body for logging / fallback display.
 */
export function formatReminderMessage(params: {
  customerName: string;
  amount: number;
  restaurantName: string;
}): string {
  return `Hi ${params.customerName}, this is a friendly reminder that you have an outstanding balance of \u20B9${params.amount.toLocaleString("en-IN")} at ${params.restaurantName}. Please settle at your convenience. Thank you!`;
}
