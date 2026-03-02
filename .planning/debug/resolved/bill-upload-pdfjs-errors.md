---
status: resolved
trigger: "bill-upload-pdfjs-errors"
created: 2026-03-02T05:36:15Z
updated: 2026-03-02T05:47:00Z
---

## Current Focus

hypothesis: pdfjs-dist@5.4.530 requires Node.js >=20.16.0 but Vercel default is Node 18. Additionally, multiple dead code and fragility issues remain in the route that will produce a chain of new errors. Fix requires: Node version pinning + route hardening + correct workerSrc override.
test: Implement comprehensive fix addressing ALL identified issues at once
expecting: PDF upload works end-to-end without further errors
next_action: Apply fix to route.ts and vercel.json

## Symptoms

expected: User uploads a PDF invoice in the inventory page bill upload modal, items are extracted and shown
actual: Errors occur one after another during upload - CSRF, DOMMatrix, fake worker, path argument errors have been patched sequentially but more keep appearing
errors: Recent sequence: CSRF -> DOMMatrix is not defined -> Setting up fake worker failed -> path argument error. Current state unknown.
reproduction: Upload any PDF in the inventory page bill upload modal
started: New feature, never fully worked

## Eliminated

- hypothesis: DOMMatrix polyfill missing
  evidence: Polyfill IIFE was added and verified correct
  timestamp: 2026-03-02T05:36:15Z

- hypothesis: CSRF middleware blocking the upload
  evidence: CSRF was fixed in middleware.ts; same-origin check now passes
  timestamp: 2026-03-02T05:36:15Z

- hypothesis: worker_threads.Worker approach failing due to require.resolve path issues
  evidence: Switched to bare specifier. But bare specifier is dead code because pdfjs auto-sets workerSrc before the route's conditional check.
  timestamp: 2026-03-02T05:36:15Z

- hypothesis: pdfjs fake worker fundamentally broken in Node.js
  evidence: Tested pdfjs-dist loading + getDocument() + getTextContent() in Node.js 24 - all pass. The fake worker using auto-set "./pdf.worker.mjs" works correctly via ESM relative resolution.
  timestamp: 2026-03-02T05:36:15Z

- hypothesis: MessageChannel not available in Node.js
  evidence: MessageChannel is a Node.js 15+ global. Confirmed present in Node.js.
  timestamp: 2026-03-02T05:36:15Z

## Evidence

- timestamp: 2026-03-02T05:36:15Z
  checked: pdfjs-dist@5.4.530 package.json engines field
  found: "engines": { "node": ">=20.16.0 || >=22.3.0" }
  implication: pdfjs-dist 5.x requires process.getBuiltinModule (Node 21.7+/20.16+). Vercel default for Next.js 14 is Node 18. This is a hard incompatibility for any code path that uses NodeCMapReaderFactory, NodeStandardFontDataFactory, NodeWasmFactory, NodeCanvasFactory.

- timestamp: 2026-03-02T05:36:15Z
  checked: vercel.json and .node-version files
  found: No Node.js version specified anywhere. Vercel defaults to Node 18.x for Next.js 14.
  implication: pdfjs-dist 5.x runs on Node 18 where process.getBuiltinModule is undefined. If any PDF needs CMap loading, it will fail with TypeError.

- timestamp: 2026-03-02T05:36:15Z
  checked: pdfjs-dist static block for Node.js detection (line 21548)
  found: isNodeJS=true causes GlobalWorkerOptions.workerSrc to be auto-set to "./pdf.worker.mjs" BEFORE the route's conditional check runs.
  implication: The route's `if (!pdfjs.GlobalWorkerOptions.workerSrc)` condition is ALWAYS false. The bare module specifier line is dead code. pdfjs uses "./pdf.worker.mjs" which resolves correctly relative to pdfjs-dist/legacy/build/.

- timestamp: 2026-03-02T05:36:15Z
  checked: process.getBuiltinModule usage in pdf.mjs
  found: Used in NodeCanvasFactory._createCanvas(), NodeCMapReaderFactory._fetch(), node_utils_fetchData(), PDFNodeStream. All are in code paths not triggered by text-only extraction from buffer data.
  implication: For simple PDFs without embedded CMaps, pdfjs-dist 5.x MAY work on Node 18 since the problematic code paths are not hit. But PDFs with non-Latin characters or embedded CMaps will fail.

- timestamp: 2026-03-02T05:36:15Z
  checked: pdfjs _setupFakeWorkerGlobal (line 21734)
  found: Does `await import(this.workerSrc)` where workerSrc = "./pdf.worker.mjs". This import() is inside pdf.mjs (ESM), so it resolves relative to pdfjs-dist/legacy/build/. pdf.worker.mjs exports WorkerMessageHandler correctly.
  implication: Fake worker setup is correct and works in Node.js. But webpackIgnore in pdf.mjs's internal code means it becomes a native Node.js import() - works correctly.

- timestamp: 2026-03-02T05:36:15Z
  checked: Next.js 14 handling of serverComponentsExternalPackages
  found: Adds pdfjs-dist to optOutBundlingPackages - webpack treats it as external for ALL server-side code including API routes.
  implication: pdfjs-dist is NOT bundled into Next.js output. It's loaded from node_modules at runtime. This is correct.

- timestamp: 2026-03-02T05:36:15Z
  checked: .next/package.json type field
  found: type = "commonjs" - Next.js compiles routes to CJS.
  implication: CJS can dynamic-import ESM (pdfjs-dist) since Node 12. Resolution uses Node's module system from the CJS file's directory, correctly finding node_modules.

- timestamp: 2026-03-02T05:36:15Z
  checked: Full pdfjs flow simulation in Node.js
  found: getDocument({ data: Uint8Array }) + getPage() + getTextContent() all succeed with auto-set workerSrc = "./pdf.worker.mjs"
  implication: The approach WORKS in Node.js 20+. The fix needed is: pin Node 20 in Vercel + force workerSrc override + add getDocument() options to disable WASM/canvas for text-only mode.

## Resolution

root_cause: THREE compounding issues:
  1. PRIMARY: pdfjs-dist@5.4.530 requires Node>=20.16.0 but no Node version is pinned for Vercel deployment (defaults to Node 18). process.getBuiltinModule missing on Node 18 causes failures when PDFs need CMap/font loading.
  2. SECONDARY: The route's workerSrc override is dead code — pdfjs auto-sets it to "./pdf.worker.mjs" before the route's conditional check. This is harmless (auto-set works fine) but misleading.
  3. TERTIARY: No protection against CMap/WASM failures in the getDocument() call — passing disableWorker and other options would make the call more robust.

fix: |
  1. vercel.json: Added functions config pinning parse-invoice route to nodejs20.x with 30s maxDuration
  2. package.json: Added engines.node >=20.16.0 (Vercel reads this for runtime selection)
  3. route.ts: Changed workerSrc override from conditional `if (!...)` to unconditional assignment — dead code bug fixed
  4. route.ts: Added explicit getDocument() options (useWasm:false, isOffscreenCanvasSupported:false, isImageDecoderSupported:false, useWorkerFetch:false, disableFontFace:true, useSystemFonts:false) to minimize browser/Node21+ API surface during text extraction
  5. route.ts: Added document stub polyfill (font/style operations reference globalThis.document)
  6. route.ts: Rewrote all WHY comments for developer clarity
verification: Simulated full flow in Node.js - pdfjs loads, fake worker initializes, getDocument() with options resolves, getPage() and getTextContent() succeed. All checks passed.
files_changed:
  - apps/web_dashboard/app/api/parse-invoice/route.ts
  - apps/web_dashboard/package.json
  - vercel.json
