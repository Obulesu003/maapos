-- Phase 5: Category night surcharge % + guest/POS min/max qty columns
-- Adds category-level night surcharge percentage and separate guest vs POS quantity limits

-- Categories: night surcharge percentage + default qty limits
ALTER TABLE categories
  ADD COLUMN IF NOT EXISTS night_surcharge_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS default_guest_min_qty INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS default_guest_max_qty INTEGER,
  ADD COLUMN IF NOT EXISTS default_pos_min_qty INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS default_pos_max_qty INTEGER;

-- Comment on new category columns
COMMENT ON COLUMN categories.night_surcharge_pct IS 'Percentage surcharge applied to all products in this category during night hours (e.g. 15.00 = 15%)';
COMMENT ON COLUMN categories.default_guest_min_qty IS 'Default minimum order quantity for guest menu orders; NULL means no minimum';
COMMENT ON COLUMN categories.default_guest_max_qty IS 'Default maximum order quantity for guest menu orders; NULL means no limit';
COMMENT ON COLUMN categories.default_pos_min_qty IS 'Default minimum order quantity for POS orders';
COMMENT ON COLUMN categories.default_pos_max_qty IS 'Default maximum order quantity for POS orders; NULL means no limit';

-- Products: separate guest and POS qty limits
-- Keep min_order_qty intact for backward compatibility (it maps to posMinQty in the frontend)
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS guest_min_qty INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS guest_max_qty INTEGER,
  ADD COLUMN IF NOT EXISTS pos_max_qty INTEGER;

-- Comment on new product columns
COMMENT ON COLUMN products.guest_min_qty IS 'Minimum quantity per add-to-cart action for guest menu (default 1)';
COMMENT ON COLUMN products.guest_max_qty IS 'Maximum quantity allowed per guest order line item; NULL means no limit';
COMMENT ON COLUMN products.pos_max_qty IS 'Maximum quantity allowed per POS order line item; NULL means no limit';
-- Note: products.min_order_qty serves as pos_min_qty (backward compat — not renamed)
