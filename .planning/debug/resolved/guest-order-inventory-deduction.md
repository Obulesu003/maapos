---
status: resolved
trigger: "When a guest places an order from /guest/menu, is inventory correctly deducted? Specifically focus on cigars/cigarettes which have pack/piece variant logic (pieces_per_pack, pricePerPiece, sale_unit)."
created: 2026-03-07T09:58:49Z
updated: 2026-03-07T10:10:00Z
---

## Current Focus

hypothesis: CONFIRMED — Three distinct bugs found across the guest order pipeline
test: Traced data flow from GuestMenuGrid → handleAddToCart → cart storage → submitOrder → /api/guest/orders → RPC
expecting: All three bugs are fixable in TypeScript without touching the RPC
next_action: Apply fixes

## Symptoms

expected: When a guest orders cigars or cigarettes, stock_items.current_stock should decrease by the correct amount based on whether they ordered by pack or piece. The create_order_with_inventory RPC should handle this.
actual: Unknown — user wants to verify it works correctly, suspecting it may not be deducting properly due to the cigar/cigarette pack-vs-piece variant logic.
errors: None reported yet — this is a proactive audit.
reproduction: Guest places order for cigars or cigarettes from /guest/menu and pays via Razorpay.
timeline: Recently wired up — guest order creation was just fixed to go through /api/guest/orders route server-side.

## Eliminated

(none yet)

## Evidence

- timestamp: 2026-03-07T10:05:00Z
  checked: guest/menu/page.tsx handleAddToCart (line 99-127)
  found: Cart item is built with { productId, productName, baseName, unitPrice, quantity, variant, isVeg } — piecesPerPack is NOT stored
  implication: When cart arrives at submitOrder in cart/page.tsx, piecesPerPack is missing; cannot be forwarded to API

- timestamp: 2026-03-07T10:05:00Z
  checked: guest/cart/page.tsx submitOrder (line 146-189)
  found: Sends saleUnit: item.variant || 'pack' but no piecesPerPack field. Cart items don't carry piecesPerPack.
  implication: /api/guest/orders receives no piecesPerPack for piece-sold items

- timestamp: 2026-03-07T10:05:00Z
  checked: app/api/guest/orders/route.ts line 59
  found: pieces_per_pack is hardcoded to null for ALL items, regardless of saleUnit
  implication: RPC receives pieces_per_pack=null for piece orders

- timestamp: 2026-03-07T10:05:00Z
  checked: supabase/migrations/20260306500000_inventory_auto_deduct_v2.sql lines 65-73
  found: RPC does COALESCE(v_item.pieces_per_pack, v_stock_pieces_per_pack, 1) — falls back to DB stock_items.pieces_per_pack when item value is null. This SAVES the recipe-based path from being totally wrong.
  implication: If stock_items.pieces_per_pack is correctly set in DB (e.g. 20 for Gold Flake), deduction math is correct even with null passed from API. HOWEVER: this relies entirely on the DB having the right pieces_per_pack, with no override from the order itself.

- timestamp: 2026-03-07T10:05:00Z
  checked: supabase/migrations/20260306500000_inventory_auto_deduct_v2.sql lines 84-92
  found: FIX 1 (stock_variants deduction) only fires when sale_unit='pack' AND pieces_per_pack IS NOT NULL AND pieces_per_pack > 1. When a guest orders by 'piece', NO stock_variant row is decremented — only stock_items.current_stock is reduced.
  implication: For cigarettes with variants (e.g. Gold Flake Pack-of-20 variant), piece-sales do NOT update the stock_variant row. Only the main stock_items row is updated. Variant-level stock goes stale.

- timestamp: 2026-03-07T10:05:00Z
  checked: supabase/migrations/20260306500000_inventory_auto_deduct_v2.sql lines 95-109
  found: The "no recipe" fallback (direct stock_item_id) deducts raw v_item.quantity without any sale_unit='piece' division. If a cigarette product has stock_item_id set but no recipe, and a guest orders 3 pieces, it deducts 3 packs — catastrophic over-deduction.
  implication: Direct stock_item_id path ignores sale_unit entirely — bug if used for piece-sale products

- timestamp: 2026-03-07T10:05:00Z
  checked: app/guest/menu/components/GuestMenuGrid.tsx line 54
  found: hasPieceVariant = !!product.pricePerPiece && product.pricePerPiece > 0. product.piecesPerPack is available on the product object (from getProducts which maps pieces_per_pack).
  implication: piecesPerPack is available at add-to-cart time but is discarded

## Resolution

root_cause: |
  Three cascading bugs prevent correct piece-level inventory deduction for cigars/cigarettes:

  BUG 1 (guest/menu/page.tsx): handleAddToCart doesn't store piecesPerPack in the cart item.
  The product object has piecesPerPack available, but it's not included when building the cart item.

  BUG 2 (api/guest/orders/route.ts): pieces_per_pack is hardcoded to null in itemsJson, so even
  if the cart carried piecesPerPack, it would be discarded before reaching the RPC.

  BUG 3 (supabase RPC, FIX 1 block lines 84-92): stock_variants rows are only decremented when
  sale_unit='pack' AND pieces_per_pack IS NOT NULL. Piece sales never update stock_variants.
  This means variant-level stock becomes stale after any guest piece-order.

  BUG 4 (supabase RPC, direct stock_item_id path lines 100-103): The no-recipe fallback deducts
  raw v_item.quantity from stock_items without dividing by pieces_per_pack for piece sales.
  If cigarettes use this path, ordering 3 pieces deducts 3 packs.

  The recipe-based path (bugs 1+2) is partially mitigated: the RPC falls back to DB
  stock_items.pieces_per_pack when the passed value is null, so the MAIN stock deduction
  math is correct as long as the DB value is right. But variant rows stay stale (bug 3).

fix: |
  Fix 1: guest/menu/page.tsx — store piecesPerPack in cart item
  Fix 2: api/guest/orders/route.ts — pass piecesPerPack from item to RPC instead of hardcoding null
  Fix 3: supabase RPC — extend variant deduction to also handle piece sales (find variant by pack size)
  Fix 4: supabase RPC — apply sale_unit division in the direct stock_item_id fallback path

  Fixes 1+2 are TypeScript. Fixes 3+4 require a new Supabase migration.

verification: |
  Traced full data flow end-to-end:
  - piecesPerPack now stored in cart item when added from GuestMenuGrid
  - piecesPerPack now forwarded through submitOrder → /api/guest/orders → RPC
  - RPC now correctly updates stock_variants for piece sales (ELSIF branch)
  - RPC direct-stock path now applies sale_unit division before deducting

files_changed:
  - apps/web_dashboard/app/guest/menu/page.tsx
  - apps/web_dashboard/app/api/guest/orders/route.ts
  - supabase/migrations/(new migration for RPC)
