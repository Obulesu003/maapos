---
name: pwa-thermal-printing
description: Convert web dashboard to a Capacitor-wrapped PWA with native thermal printer support for Android and iOS
status: backlog
created: 2026-02-17T18:08:03Z
---

# PRD: PWA + Native Thermal Printing

## Executive Summary

Convert the existing Next.js web dashboard into a Capacitor-wrapped Progressive Web App distributed via Google Play Store and Apple App Store. The primary driver is native thermal printer support (Bluetooth, USB, WiFi/Network) on both Android and iOS tablets — something the browser `window.print()` API cannot reliably do, especially for ESC/POS receipt printers.

The web app continues to work as-is in browsers. Capacitor adds a thin native shell that unlocks Bluetooth, USB OTG, and TCP socket APIs for direct ESC/POS printer communication.

## Problem Statement

**Current state:** The POS, KDS, and receipt printing use `react-to-print` and browser `window.print()`. This works on desktops with USB printers but fails or is unreliable on mobile tablets:

- **Bluetooth thermal printers** — Web Bluetooth API is not supported on iOS Safari and has limited support on Android WebViews
- **USB OTG printers** — No browser API for direct USB device access on mobile
- **WiFi/Network printers** — Browser cannot open raw TCP sockets for ESC/POS commands
- **No offline support** — If internet drops mid-service, the POS becomes unusable
- **No app store presence** — Staff must navigate to a URL and manually bookmark; no push notifications for order alerts

**Why now:** Restaurant staff use Android tablets and iPads at the counter. Every print job (receipt, KOT, bill) going through the browser print dialog adds friction and is error-prone on mobile.

## User Stories

### US1: Counter Staff prints receipt on Bluetooth thermal printer
**As a** counter staff member using an Android tablet,
**I want to** tap "Print" on a completed order and have it print instantly on the paired Bluetooth thermal printer,
**So that** I don't have to navigate browser print dialogs or connect to a desktop.

**Acceptance Criteria:**
- App discovers and pairs with Bluetooth thermal printers (ESC/POS)
- Print button sends ESC/POS commands directly — no browser dialog
- Receipt includes logo, branding, QR code, itemized bill, tax breakdown
- Works when tablet has no internet (offline mode with cached menu/settings)
- Print completes in < 3 seconds

### US2: Kitchen staff receives KOT on network thermal printer
**As a** kitchen display operator,
**I want** KOTs to auto-print on the kitchen's WiFi thermal printer when a new order comes in,
**So that** the kitchen never misses an order even if the KDS screen is busy.

**Acceptance Criteria:**
- App connects to network printer via IP:port (TCP socket)
- KOT includes restaurant name, order number, table, items with modifiers, priority
- Auto-print triggers on new order (via realtime subscription)
- Manual reprint available from KDS order card

### US3: Manager installs app from Play Store / App Store
**As a** restaurant manager,
**I want to** install the POS app from the app store on new tablets,
**So that** setup is as simple as download + login — no URL bookmarking.

**Acceptance Criteria:**
- App listed on Google Play Store and Apple App Store
- First launch shows login screen
- After login, app loads POS/KDS/Admin based on role
- Push notifications for order alerts (optional, phase 2)

### US4: POS works during internet outage
**As a** counter staff,
**I want** the POS to continue taking orders and printing receipts when WiFi drops,
**So that** service is never interrupted.

**Acceptance Criteria:**
- Menu, settings, and customer data cached locally (IndexedDB/SQLite)
- Orders created offline are queued and synced when connectivity resumes
- Receipts print from cached data — no network required
- Visual indicator shows offline status
- Existing `offline-queue.ts` enqueueAction pattern is extended

### US5: Staff pairs a new printer from app settings
**As a** manager,
**I want to** scan for available printers (Bluetooth/USB/WiFi) from within the app settings,
**So that** I can add or switch printers without IT help.

**Acceptance Criteria:**
- Settings > Printers page lists discovered Bluetooth devices
- Manual IP:port entry for network printers
- Test print button sends a sample receipt
- Selected printer saved per-station (KDS printer vs POS printer)
- Printer config persisted to backend (outlet settings JSONB)

## Requirements

### Functional Requirements

#### F1: Capacitor Shell
- Wrap existing Next.js export (`next export` or SSG pages) in Capacitor
- Configure `capacitor.config.ts` with app ID, name, server URL (or local assets)
- Android and iOS projects generated via `npx cap add android` / `npx cap add ios`
- Live reload during development via `capacitor.config.ts` server URL

#### F2: Print Service Abstraction
- Create a unified `PrintService` interface:
  ```
  interface PrintService {
    discover(): Promise<Printer[]>
    connect(printer: Printer): Promise<void>
    print(data: ESCPOSCommand[]): Promise<void>
    disconnect(): void
  }
  ```
- **BluetoothPrintService** — uses `@nicepkg/capacitor-bluetooth-printer` or equivalent
- **USBPrintService** — uses Capacitor USB plugin for OTG-connected printers
- **NetworkPrintService** — uses `@nicepkg/capacitor-tcp` or raw TCP socket plugin
- **BrowserPrintService** — fallback for web (existing `react-to-print` / `window.print()`)
- Runtime detection: if running in Capacitor → use native services; if browser → use BrowserPrintService

#### F3: ESC/POS Receipt Generator
- Convert receipt layout (currently HTML in `ReceiptDialog.tsx` and `print-service.ts`) to ESC/POS byte commands
- Support: text alignment, bold, font size, cut paper, barcode/QR code, logo bitmap
- Reuse existing receipt data structures (`ReceiptData` interface)
- Library: `escpos-buffer` or custom ESC/POS encoder

#### F4: ESC/POS KOT Generator
- Convert KOT layout (currently HTML in `KdsPrintSlip.tsx`) to ESC/POS commands
- Support: restaurant name, order number, table, item list with modifiers, priority flag

#### F5: Printer Settings UI
- New section in Admin Settings: "Printers"
- List paired/discovered printers
- Assign printer to role: "POS Receipt Printer", "KDS/KOT Printer"
- Test print button
- Persist printer config in outlet settings JSONB

#### F6: Offline Support (Service Worker + Cache)
- Service worker caches app shell, menu data, settings
- IndexedDB stores: menu items, customer list, outlet settings
- Offline order queue (extend existing `offline-queue.ts`)
- Sync indicator in UI header

#### F7: App Store Distribution
- **Android:** Capacitor Android project → signed APK/AAB → Google Play Console
- **iOS:** Capacitor iOS project → Xcode archive → App Store Connect
- App icons, splash screens, store listing metadata
- Deep linking support (open specific order/page from notification)

### Non-Functional Requirements

#### Performance
- App launch to interactive: < 3 seconds on mid-range tablet
- Print job (tap to paper): < 3 seconds via Bluetooth, < 1 second via network
- Offline mode activation: automatic within 2 seconds of connectivity loss

#### Security
- All API calls use existing JWT auth (`maa_token`)
- Printer connections use standard Bluetooth/TCP — no sensitive data in pairing
- Offline cached data encrypted at rest (Capacitor Secure Storage for tokens)
- No credentials stored in plaintext

#### Compatibility
- Android 10+ (API 29+) — covers 95%+ of tablets in market
- iOS 15+ — covers iPad Air 2 and newer
- Thermal printers: ESC/POS compatible (Epson, Star, Rongta, Generic 80mm/58mm)

#### Scalability
- Printer abstraction supports adding new printer types without changing UI
- Offline queue handles 500+ orders before sync

## Success Criteria

| Metric | Target |
|--------|--------|
| Print success rate (Bluetooth) | > 98% |
| Print success rate (Network) | > 99.5% |
| Time to print receipt | < 3s Bluetooth, < 1s Network |
| Offline order creation | Works for 4+ hours without sync |
| App Store rating | 4.0+ after 50 reviews |
| Staff adoption | 100% of outlets using app within 1 month of launch |
| Setup time (new tablet) | < 10 minutes including printer pairing |

## Constraints & Assumptions

### Constraints
- **Capacitor plugin ecosystem** — Must find reliable, maintained plugins for Bluetooth printing on both platforms. If no suitable plugin exists, may need a custom native plugin.
- **iOS Bluetooth limitations** — iOS requires MFi certification for some Bluetooth profiles. ESC/POS printers typically use Bluetooth Classic (SPP), which iOS restricts. Many thermal printers now support BLE, which iOS does allow. Printer compatibility list needed.
- **Next.js SSR vs Static** — Capacitor works best with static assets. Pages using `getServerSideProps` need to be converted to client-side fetching (most already are since the app uses `'use client'` throughout).
- **Apple review process** — App Store review can take 1-7 days. Need to plan for rejection cycles.

### Assumptions
- Restaurant WiFi is available for initial setup and periodic sync
- Thermal printers are ESC/POS compatible (covers 95%+ of receipt printers)
- Staff have basic familiarity with app installation from stores
- Existing Supabase backend requires no changes (all APIs work from mobile)

## Out of Scope

- **Payment terminal integration** (card reader hardware) — separate PRD
- **QR code scanner for table ordering** — camera access can be added later
- **Multi-printer routing** (auto-route drinks to bar printer, food to kitchen) — phase 2
- **Tablet MDM (Mobile Device Management)** — enterprise tablet lockdown is not our concern
- **Custom printer firmware** — we work with standard ESC/POS protocol only
- **Windows/macOS native apps** — desktop continues to use browser

## Dependencies

### External
- Capacitor 6+ framework
- Capacitor Bluetooth plugin (evaluate: `@nicepkg/capacitor-bluetooth-printer`, `capacitor-bluetooth-serial`)
- Capacitor TCP socket plugin (for network printers)
- ESC/POS encoder library (`escpos-buffer` or similar)
- Google Play Developer Account ($25 one-time)
- Apple Developer Account ($99/year)

### Internal
- Existing `print-service.ts` receipt data structures
- Existing `ReceiptDialog.tsx` and `KdsPrintSlip.tsx` layouts (converted to ESC/POS)
- Existing `offline-queue.ts` pattern
- Outlet settings JSONB column (for printer config storage)
- Supabase auth + realtime (works unchanged from mobile)

## Implementation Phases

### Phase 1: Capacitor Shell + PWA Basics (1 epic)
- Add Capacitor to the project
- Configure Android + iOS builds
- Service worker for offline caching
- App icons and splash screens
- Basic "install and login" flow works on both platforms

### Phase 2: Native Thermal Printing (1 epic)
- PrintService abstraction layer
- Bluetooth printer discovery + pairing
- Network printer TCP connection
- ESC/POS receipt generator (convert from HTML)
- ESC/POS KOT generator
- Printer settings UI in admin

### Phase 3: Offline Mode + Sync (1 epic)
- IndexedDB cache for menu, settings, customers
- Offline order queue with conflict resolution
- Sync indicator UI
- Background sync when connectivity resumes

### Phase 4: App Store Distribution (1 epic)
- Store listing metadata, screenshots
- Android AAB signing + Play Console upload
- iOS Xcode archive + App Store Connect upload
- Beta testing via TestFlight / Play Console internal track
- Production release

## Technical Architecture

```
┌─────────────────────────────────────────┐
│           Capacitor Native Shell         │
│  ┌─────────┐ ┌──────────┐ ┌──────────┐  │
│  │Bluetooth│ │   TCP    │ │   USB    │  │
│  │ Plugin  │ │  Plugin  │ │  Plugin  │  │
│  └────┬────┘ └────┬─────┘ └────┬─────┘  │
│       └──────┬────┴────────────┘         │
│         PrintService Abstraction          │
├─────────────────────────────────────────┤
│        Next.js Web App (existing)        │
│  ┌──────┐ ┌─────┐ ┌──────┐ ┌────────┐  │
│  │ POS  │ │ KDS │ │Admin │ │ Khata  │  │
│  └──────┘ └─────┘ └──────┘ └────────┘  │
│         ┌──────────────────┐             │
│         │  Supabase Client │             │
│         └────────┬─────────┘             │
├──────────────────┼──────────────────────┤
│    Service Worker + IndexedDB Cache      │
├──────────────────┼──────────────────────┤
│           Supabase Backend               │
│    (Auth, DB, Edge Functions, Realtime)  │
└──────────────────────────────────────────┘
```

## Risks

| Risk | Probability | Impact | Mitigation |
|------|------------|--------|------------|
| iOS Bluetooth Classic restriction blocks printer | Medium | High | Test with BLE printers; maintain printer compatibility list |
| Capacitor plugin abandoned/unmaintained | Low | High | Fork plugin; keep native bridge minimal |
| Offline sync conflicts (same order modified) | Low | Medium | Last-write-wins with conflict log for manager review |
| App Store rejection | Medium | Medium | Follow guidelines strictly; plan for 2 rejection cycles |
| ESC/POS command differences between printer brands | Medium | Medium | Test with top 3 printer brands; abstract brand quirks |
