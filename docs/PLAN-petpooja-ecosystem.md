# PLAN-petpooja-ecosystem

> **Goal:** Build a comprehensive, offline-first restaurant management ecosystem (Android/iOS Billing App + Web Dashboard) on Azure, replicating 100% of the core functionality.

## 1. Overview
A high-performance, dual-interface system:
1.  **Staff App (Flutter):** Offline-first POS for Windows/Android/iOS. Handles Billing, Table Management, KOT.
2.  **Owner Dashboard (Next.js):** Cloud-based control center for Analytics, Inventory, and CRM.

## 2. Success Criteria
- [ ] **Offline Resilience:** 5-day offline buffer; auto-sync on reconnect.
- [ ] **Speed:** Bill generation < 3 clicks.
- [ ] **Integrations:** Mock Zomato/Swiggy hooks + WhatsApp API.
- [ ] **Inventory:** Real-time consumption based on recipes.
- [ ] **Security:** Role-based access (PIN/Swipe).

## 3. Tech Stack

| Component | Tech | Rationale |
|-----------|------|-----------|
| **Mobile App** | **Flutter (Dart)** | Single codebase for Android/iOS/Windows POS. Pixel-perfect "Premium" UI. |
| **Web Dashboard** | **Next.js 14** | SEO-friendly, fast, rich data visualization. |
| **Backend** | **Azure Functions** | Serverless Node.js. Cost-effective for uneven traffic. |
| **Database** | **Azure SQL (Cloud)** <br> **Drift (Local)** | Relational data integrity. Drift provides type-safe SQLite offline. |
| **Storage** | **Azure Blob** | Menu images, invoice PDFs. |
| **Sync** | **WorkManager** | Background sync jobs. |

## 4. File Structure (Unified)

```
/
├── apps/
│   ├── mobile_pos/      # Flutter (Staff App)
│   │   ├── lib/features/
│   │   │   ├── billing/ # POS Keypad, Cart
│   │   │   ├── tables/  # Table Layout, TAT
│   │   │   ├── kds/     # Kitchen Display System
│   │   │   └── auth/    # PIN/Swipe Logic
│   │
│   └── web_dashboard/   # Next.js (Owner Admin)
│       ├── app/(routes)/
│       │   ├── inventory/
│       │   ├── crm/
│       │   └── analytics/
│
├── backend/             # Azure Functions
│   ├── src/functions/
│   │   ├── inventory/   # Recipe deduction logic
│   │   └── aggregator/  # Zomato/Swiggy webhooks
│
└── docs/                # Architecture & Plans
    └── PLAN-petpooja-ecosystem.md
```

## 5. Detailed Task Breakdown

### Phase 1: Foundation & "Dual-Interface" Architecture

| ID | Task | Agent | Details |
|----|------|-------|---------|
| 1.1 | **Azure SQL Schema** | `database-architect` | Tables: `Tenants`, `Users` (Staff), `Roles`, `Products`, `Orders`. |
| 1.2 | **Local DB (Drift)** | `mobile-developer` | SQLite entities mirroring Cloud. Sync Status flags (`synced`, `dirty`, `deleted`). |
| 1.3 | **Staff Auth System** | `mobile-developer` | 4-digit PIN UI. Role-based permissions (Manager vs Waiter). |
| 1.4 | **Web Dashboard Shell** | `frontend-specialist` | Next.js App Router + Tailwind. Auth Gate (Owner Login). |

### Phase 2: Staff & Kitchen Workflow (The "Fast" Layer)

| ID | Task | Agent | Details |
|----|------|-------|---------|
| 2.1 | **Billing UI** | `mobile-developer` | High-contrast touch keypad. "3-click" bill generation. |
| 2.2 | **Table Management** | `mobile-developer` | Visual grid of tables. Color coding (Vacant, Occupied, Billed). Tracks TAT. |
| 2.3 | **KOT Logic** | `mobile-developer` | "Print KOT" triggers thermal printer command (ESC/POS). |
| 2.4 | **KDS Module** | `mobile-developer` | Digital Kitchen View. Real-time order push (WebSockets/SignalR). |
| 2.5 | **Aggregator Interface**| `backend-specialist` | Webhook endpoints for Zomato/Swiggy. "Loud Ring" notification logic in App. |

### Phase 3: Intelligent Inventory (The "Profit" Layer)

| ID | Task | Agent | Details |
|----|------|-------|---------|
| 3.1 | **Recipe Builder** | `frontend-specialist` | UI to map Product (Burger) -> Ingredients (Bun, Patty). |
| 3.2 | **Auto-Consumption** | `backend-specialist` | Azure Function: `OnOrderComplete` -> Deduct raw materials from Stock. |
| 3.3 | **Supplier Hub** | `frontend-specialist` | Marketplace UI list. Purchase Order generation. |
| 3.4 | **Food Costing** | `backend-specialist` | Cron Job: Calculate daily COGS vs Revenue = Profit Margin. |

### Phase 4: CRM & Marketing

| ID | Task | Agent | Details |
|----|------|-------|---------|
| 4.1 | **E-Billing Core** | `backend-specialist` | Generate PDF bill. Integration with WhatsApp API provider (e.g., Twilio/Interakt). |
| 4.2 | **Customer Segments** | `database-architect` | SQL Views: "High Spenders" (>2k), "Dormant" (>30 days). |
| 4.3 | **Marketing Campaigns**| `frontend-specialist` | UI to send bulk video/image messages to segments. |

### Phase 5: Advanced Analytics & Polish

| ID | Task | Agent | Details |
|----|------|-------|---------|
| 5.1 | **Leakage Reports** | `backend-specialist` | Track Void Bills, Cancellations, Complimentary items. |
| 5.2 | **TAT Analytics** | `frontend-specialist` | Histogram of table usage times. |
| 5.3 | **Auto-Emailer** | `backend-specialist` | Cron Job: `SendDailyReport` at 11 PM to Owner. |
| 5.4 | **Support Hook** | `mobile-developer` | "Callback" button triggering PagerDuty/Email alert to support team. |

## 6. Phase X: Verification Checklist

- [ ] **Offline Sync:** Turn off internet, run a full dinner service (50 orders), reconnect. Verify Inventory deducted correctly.
- [ ] **Load Test:** Simulate 100 restaurants syncing simultaneously.
- [ ] **UI Polish:** Verify Glassmorphism and Animations on Android/iOS.
- [ ] **Security:** Verify Waiter cannot access Owner Dashboard features.

## ✅ PHASE X COMPLETE
- Lint: [ ]
- Security: [ ]
- Build: [ ]
- Date: [ ]
