# 🚀 Maa Ecosystem - Go-Live Deployment Guide

To take this application from "Development Mode" to "Real World Restaurant", you need to sign up for the following services and obtain these credentials.

## 1. Payment & Soundbox (Paytm Business) 🔊
*Essential for the "Auto-Verification" and Soundbox feature.*

*   **Sign Up:** [Paytm for Business](https://business.paytm.com/)
*   **Hardware:** Order a "Paytm Soundbox" (approx ₹299/month).
*   **Required Credentials:**
    1.  **Merchant VPA (UPI ID):**  
        *   *Where to find:* Paytm Business App Profile.
        *   *Example:* `9876543210@paytm` or `maa.restaurant@paytm`
        *   *Where to put in Code:*  
            `apps/mobile_pos/lib/features/billing/split_bill_dialog.dart` (Line 46 approx)

## 2. Cloud Backend (Microsoft Azure) ☁️
*Required to run the API that connects the App to the Database.*

*   **Sign Up:** [Azure Free Account](https://azure.microsoft.com/free/)
*   **Resources to Create:**
    1.  **Function App:** (Node.js 18 LTS) -> Hosts your API.
    2.  **Azure SQL Database:** (Basic Tier is fine - approx ₹350/mo) -> Stores Menu & Orders.
*   **Required Credentials:**
    *   **SQL Connection String:**
        *   *Format:* `Server=tcp:maa-server.database.windows.net...`
        *   *Where to put:* `backend/local.settings.json` (for local) and Azure Portal "Environment Variables" (for prod).

## 3. Hardware Requirements 📱
*   **POS Tablet:**
    *   Samsung Galaxy Tab A9 (8 inch) or Lenovo M10.
    *   *Why:* Perfect size for handheld waiter mode.
*   **Kitchen Printer (Optional):**
    *   Any **EPSON** or **TVS** Thermal Printer (LAN/WiFi).
    *   *Config:* You need the **Printer IP Address** (e.g., `192.168.1.200`).

## 5. Webhook Configuration (For Auto-Verify) 🪝
*Where to get the URL for Paytm Dashboard?*

### Option A: Testing Locally (Right Now)
1.  Run `npm start` in backend.
2.  Install **ngrok**: `npm install -g ngrok`
3.  Run: `ngrok http 7071`
4.  Copy the HTTPS URL (e.g., `https://abc-123.ngrok-free.app`).
5.  **Your Webhook URL:** `https://abc-123.ngrok-free.app/api/paymentWebhook`

### Option B: Production (On Azure)
1.  Deploy your backend to Azure.
2.  Go to Azure Portal -> Function App -> Overview.
3.  Copy the **URL**.
4.  **Your Webhook URL:** `https://your-app-name.azurewebsites.net/api/paymentWebhook`

---

## 🏁 Final Checklist

- [ ] Updated `split_bill_dialog.dart` with REAL Paytm VPA.
- [ ] Created Azure Account.
- [ ] Added Webhook URL to Paytm Dashboard.
- [ ] Installed `flutter` on the POS Laptop/PC.
- [ ] Connected Tablet to WiFi.
