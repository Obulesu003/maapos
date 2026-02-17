---
name: pwa-thermal-printing
status: backlog
created: 2026-02-17T18:10:30Z
progress: 0%
prd: .claude/prds/pwa-thermal-printing.md
github: https://github.com/Obulesu003/maapos/issues/81
---

# Epic: PWA + Native Thermal Printing

## Overview

Wrap the existing Next.js web dashboard in Capacitor for Play Store and App Store distribution, and add a native thermal printer abstraction that sends ESC/POS commands directly to Bluetooth, USB, and network printers — eliminating the browser print dialog on mobile. The existing browser-based printing (`react-to-print`, `print-service.ts`) continues to work unchanged on desktop.

## Architecture Decisions

### 1. Capacitor over React Native rewrite
**Decision:** Use Capacitor to wrap the existing Next.js app.
**Rationale:** Zero UI rewrite. The app is already `'use client'` throughout and fetches data client-side. Capacitor loads it in a WebView with native plugin bridges. This saves months of work compared to a React Native port.

### 2. Static export for Capacitor, live server for dev
**Decision:** Use `next export` (static HTML/CSS/JS) bundled into the Capacitor app. During development, point Capacitor at the dev server URL.
**Rationale:** Removes server dependency on the device. All API calls already go to Supabase (external), so no Next.js server needed at runtime. Middleware (auth redirect) can be replicated client-side.

### 3. ESC/POS byte commands over HTML printing
**Decision:** Generate raw ESC/POS byte arrays for thermal printers instead of rendering HTML.
**Rationale:** HTML → browser print dialog doesn't work in mobile WebViews. ESC/POS is the universal thermal printer protocol. The existing `ReceiptData` interface from `print-service.ts` serves as the data contract — we just add a new renderer.

### 4. Printer abstraction with runtime detection
**Decision:** Create a `PrinterService` with implementations for Bluetooth, Network, USB, and Browser (fallback). Detect at runtime whether we're in Capacitor or browser.
**Rationale:** POS code calls `printerService.print(receiptData)` without caring about the connection type. Easy to add new printer types later.

### 5. Leverage existing offline infrastructure
**Decision:** Extend the existing `offline-sync.ts` + `offline-queue` store rather than building new offline support.
**Rationale:** The offline queue, backoff, health check, and `useNetworkStatus` hook already exist and work. We just need to ensure menu/settings data is cached in IndexedDB for offline receipt generation.

## Technical Approach

### Frontend Components

**New files:**
- `app/lib/printer/printer-service.ts` — Abstract `PrinterService` interface
- `app/lib/printer/escpos-encoder.ts` — Converts `ReceiptData` and KOT data to ESC/POS byte arrays
- `app/lib/printer/bluetooth-printer.ts` — Capacitor Bluetooth implementation
- `app/lib/printer/network-printer.ts` — TCP socket implementation
- `app/lib/printer/browser-printer.ts` — Existing `react-to-print` wrapped as PrinterService
- `app/lib/printer/printer-store.ts` — Zustand store for selected printer config
- `app/(authenticated)/admin/settings/components/PrinterSettings.tsx` — Printer discovery, pairing, test print UI

**Modified files:**
- `app/(authenticated)/pos/components/dialogs/ReceiptDialog.tsx` — Call `printerService.print()` instead of `window.print()` when in Capacitor
- `app/components/kds/KdsPrintSlip.tsx` — Add ESC/POS print path alongside existing HTML
- `app/lib/print-service.ts` — Add `menuLinkUrl` to `ReceiptData`, keep HTML path for browser
- `next.config.js` — Add `output: 'export'` for static build

**Capacitor config:**
- `capacitor.config.ts` — App ID, name, webDir pointing to Next.js export
- `android/` — Generated Android project
- `ios/` — Generated iOS project

### Backend Services

**No backend changes required.** All APIs are Supabase-hosted (auth, DB, edge functions, realtime). These work identically from a Capacitor WebView.

**Printer config storage:** Add `printerConfig` to the existing outlet `settings` JSONB column (same pattern as `menuLinkUrl`, `khataSettings`):
```json
{
  "printerConfig": {
    "receipt": { "type": "bluetooth", "address": "XX:XX:XX:XX:XX:XX", "name": "RPP02N" },
    "kot": { "type": "network", "host": "192.168.1.100", "port": 9100, "name": "Kitchen Epson" }
  }
}
```

### Infrastructure

- **Android build:** Capacitor CLI → Gradle → signed AAB → Play Console
- **iOS build:** Capacitor CLI → Xcode → archive → App Store Connect
- **CI/CD:** GitHub Actions workflow to build Android AAB + iOS archive on tag push (phase 2)

## Implementation Strategy

### Development phases (ordered by dependency):
1. **Capacitor setup + static export** — Get the app running in Android/iOS simulators
2. **ESC/POS encoder** — Build the receipt/KOT byte generator (testable without hardware)
3. **Printer abstraction + native plugins** — Bluetooth, network, USB bridges
4. **Printer settings UI** — Discovery, pairing, test print, persistence
5. **Integrate into POS/KDS** — Wire print buttons to new PrinterService
6. **Offline data caching** — Cache menu/settings in IndexedDB for offline receipts
7. **App store prep** — Icons, splash, metadata, signing, submission

### Risk mitigation:
- **iOS Bluetooth:** Test early with BLE thermal printers. Keep a compatibility list. If iOS blocks Bluetooth Classic, fall back to WiFi network printers for iOS.
- **Plugin quality:** Evaluate 2-3 Bluetooth plugins before committing. Fork if needed.
- **Static export gaps:** Audit pages for SSR-only features. The app is already `'use client'` everywhere, so risk is low.

### Testing approach:
- ESC/POS encoder: Unit tests with known byte sequences
- Printer service: Manual testing with real hardware (Bluetooth + Network printers)
- Offline mode: Airplane mode testing on real devices
- App store: TestFlight (iOS) + Internal track (Android) beta testing

## Task Breakdown Preview

- [ ] **Task 1: Capacitor project setup + static export** — Install Capacitor, configure for Next.js static export, generate Android/iOS projects, verify app loads in emulators
- [ ] **Task 2: ESC/POS receipt & KOT encoder** — Build `escpos-encoder.ts` that converts `ReceiptData` and KOT data to ESC/POS byte arrays (text, alignment, bold, cut, QR code commands)
- [ ] **Task 3: PrinterService abstraction layer** — Create `PrinterService` interface with `discover()`, `connect()`, `print()`, `disconnect()`. Implement `BrowserPrinterService` (wraps existing), `BluetoothPrinterService`, `NetworkPrinterService`. Runtime detection.
- [ ] **Task 4: Capacitor Bluetooth printer plugin integration** — Install + configure Bluetooth plugin, implement discovery and ESC/POS send for Android and iOS
- [ ] **Task 5: Network (TCP) printer support** — Install TCP socket plugin, implement direct ESC/POS send to IP:port for WiFi thermal printers
- [ ] **Task 6: Printer settings UI** — New "Printers" section in admin settings: discover printers, assign to receipt/KOT role, test print, persist config to outlet settings JSONB
- [ ] **Task 7: Wire POS receipt + KDS KOT to PrinterService** — Modify `ReceiptDialog.tsx` and `KdsPrintSlip.tsx` to call `printerService.print()` when in Capacitor, keep browser path as fallback
- [ ] **Task 8: Offline data caching** — Cache menu items, outlet settings, customer list in IndexedDB. Extend existing `offline-sync.ts` to pre-cache on login. Receipts printable offline.
- [ ] **Task 9: App store preparation + submission** — App icons (all sizes), splash screens, store listing metadata, Android AAB signing, iOS provisioning, TestFlight beta, Play Console internal track, production submission

## Dependencies

### External
- **Capacitor 6+** — Framework for native shell
- **Bluetooth plugin** — `@nicepkg/capacitor-bluetooth-printer` or `capacitor-bluetooth-serial` (evaluate both)
- **TCP socket plugin** — For network printer raw ESC/POS
- **ESC/POS reference** — Epson ESC/POS command specification
- **Google Play Developer Account** — $25 one-time fee
- **Apple Developer Account** — $99/year
- **Real thermal printer hardware** — At least 1 Bluetooth + 1 Network printer for testing

### Internal (existing, no changes needed)
- `print-service.ts` — `ReceiptData` interface (data contract for ESC/POS encoder)
- `ReceiptDialog.tsx` / `KdsPrintSlip.tsx` — Receipt and KOT UI (add ESC/POS path)
- `offline-sync.ts` + `offline-queue` store — Offline queue infrastructure
- `useNetworkStatus` hook — Connectivity status display
- Outlet `settings` JSONB column — Printer config storage

## Success Criteria (Technical)

| Criteria | Target |
|----------|--------|
| App loads in Android emulator | < 5s to interactive |
| App loads in iOS simulator | < 5s to interactive |
| Bluetooth print (receipt) | < 3s from tap to paper |
| Network print (KOT) | < 1s from tap to paper |
| ESC/POS encoder unit tests | 100% pass |
| Offline receipt print | Works with airplane mode on |
| Static export build | 0 errors, all pages render |
| Play Store accepted | First submission |
| App Store accepted | Within 2 review cycles |

## Estimated Effort

| Task | Effort |
|------|--------|
| Capacitor setup + static export | 1 day |
| ESC/POS encoder | 2 days |
| PrinterService abstraction | 1 day |
| Bluetooth plugin integration | 2 days |
| Network printer support | 1 day |
| Printer settings UI | 1 day |
| Wire POS/KDS to PrinterService | 1 day |
| Offline data caching | 1 day |
| App store prep + submission | 2 days |
| **Total** | **~12 days** |

**Critical path:** Tasks 1 → 2 → 3 → 4 → 7 (Capacitor must work before native printing can be tested)

Tasks 2 (ESC/POS encoder) and 6 (Printer UI) can be developed in parallel since the encoder is pure logic with no hardware dependency.

## Tasks Created
- [ ] #82 - Capacitor project setup + static export (parallel: false)
- [ ] #85 - ESC/POS receipt and KOT encoder (parallel: true)
- [ ] #86 - PrinterService abstraction layer (parallel: false, depends: #82, #85)
- [ ] #83 - Bluetooth printer plugin integration (parallel: true, depends: #86)
- [ ] #87 - Network TCP printer support (parallel: true, depends: #86)
- [ ] #89 - Printer settings UI (parallel: true, depends: #86)
- [ ] #84 - Wire POS receipt and KDS KOT to PrinterService (parallel: false, depends: #85, #86, #83, #87)
- [ ] #88 - Offline data caching for printing (parallel: true, depends: #82)
- [ ] #90 - App store preparation and submission (parallel: false, depends: #82, #84)

Total tasks: 9
Parallel tasks: 5 (#85, #83, #87, #89, #88)
Sequential tasks: 4 (#82, #86, #84, #90)
Estimated total effort: 96 hours (~12 days)
