# Petpooja Ecosystem Design System
> **Style:** Premium Glassmorphism & High-Contrast POS
> **Project:** Petpooja-like Ecosystem
> **Generated:** Manually (Fallback)

## 1. Core Philosophy
- **Premium Feel:** Use Glassmorphism (blur + transparency) for the *Owner Dashboard*.
- **Speed & Utility:** Use High-Contrast, opaque elements for the *Billing App* (Speed > Pretty).
- **Motion:** Subtle animations (Framer Motion / Flutter Animate) to feel "alive".

## 2. Color Palette (Tailwind / Flutter)

### Primary (Brand)
- `primary-500`: `#6366f1` (Indigo - Trust & Tech)
- `primary-600`: `#4f46e5`
- `accent-500`: `#ec4899` (Pink - "New" tag / Alerts)

### Backgrounds (Dark Mode Default)
- `bg-dark-900`: `#0f172a` (Slate 900) - Main Canvas
- `bg-dark-800`: `#1e293b` (Slate 800) - Card Background
- `glass-panel`: `rgba(30, 41, 59, 0.7)` with `backdrop-filter: blur(12px)`

### Functional (POS)
- `success-500`: `#22c55e` (Completed Order)
- `warning-500`: `#f59e0b` (KOT Printing)
- `danger-500`: `#ef4444` (Void Bill)
- `text-high-contrast`: `#ffffff` (White on Dark)

## 3. Typography

### Font Family
- **Headings:** `Outfit` or `Plus Jakarta Sans` (Modern, geometric)
- **Body:** `Inter` or `Roboto` (Legible, standard)
- **Monospace:** `JetBrains Mono` (For receipt previews / KOT)

### Scale
- `h1`: 32px / Bold (Dashboard Titles)
- `h2`: 24px / SemiBold (Section Headers)
- `body`: 16px / Regular (Standard Text)
- `caption`: 12px / Medium (Labels)

## 4. UI Patterns & Effects

### Glassmorphism (Web Dashboard)
```css
.glass-card {
  background: rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}
```

### High-Speed POS (Mobile App)
- **Touch Targets:** Minimum 48x48dp.
- **Feedback:** Visual ripple + Haptic Feedback on every tap.
- **Layout:** Grid-based Menu (4 columns on tablet).

## 5. Component Rules

### Buttons
- **Primary:** Gradient Background (Indigo -> Purple).
- **Secondary:** Outlined / Glass.
- **Destructive:** Red background, far from "Save" buttons.

### Inputs
- **Style:** Filled background (`bg-slate-800`), no borders until focus.
- **Focus:** `ring-2 ring-primary-500`.

### KOT Ticket (Visual)
- **Font:** Monospace.
- **Bg:** Yellow/White paper texture look.
- **Content:** Table # (Huge), Items (Bold), Instructions (Red).

## 6. Anti-Patterns (Avoid)
- ❌ **Low Contrast text:** Never use gray text on dark backgrounds for bill details.
- ❌ **Slow Animations:** All transitions must be < 200ms.
- ❌ **Tiny Buttons:** No button smaller than 44px in the POS app.
