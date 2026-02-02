# Maa Ecosystem 🍽️

A premium, offline-first restaurant management system built with **Flutter**, **Next.js**, and **Azure**.

## 📂 Project Structure

| Module | Location | Tech Stack | Description |
|--------|----------|------------|-------------|
| **Mobile POS** | `/apps/mobile_pos` | Flutter (Dart) | Offline-first Billing App for Android/iOS/Windows. |
| **Owner Dashboard** | `/apps/web_dashboard` | Next.js (React) | Cloud-based analytics, inventory, and CRM. |
| **Backend API** | `/backend` | Azure Functions | Serverless logic for sync, webhooks, and reporting. |
| **Docs** | `/docs` | Markdown | Architecture plans and design systems. |

## 🚀 Quick Start

### 1. Mobile POS (Staff App)
```bash
cd apps/mobile_pos
flutter pub get
flutter run
```
*   **Features:** Billing Keypad, KOT Printing, Table Management.
*   **Credentials:** Use default PIN `1234`.

### 2. Owner Dashboard (Web)
```bash
cd apps/web_dashboard
npm install
npm run dev
```
*   **URL:** `http://localhost:3000`
*   **Features:** Sales Reports, Recipe Builder, Campaign Manager.

### 3. Backend (Azure Functions)
```bash
cd backend
npm install
func start
```
*   **Endpoints:** `http://localhost:7071/api/zomatoWebhook`

## 🛠️ Key Capabilities
*   **Offline-First:** Works for 5+ days without internet (using Drift SQLite).
*   **Cross-Platform:** Single codebase for Android Tablets and iPads.
*   **Premium UI:** "Glassmorphism" design language (see `design-system/MASTER.md`).
*   **Integrations:** Zomato/Swiggy Webhooks, WhatsApp E-Billing.

---
*Built by Antigravity Agent*
