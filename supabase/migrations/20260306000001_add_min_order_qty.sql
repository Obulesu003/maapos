-- Add minimum order quantity field to products
-- Default 1 means no enforced minimum (existing behaviour preserved)
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS min_order_qty integer NOT NULL DEFAULT 1;

COMMENT ON COLUMN products.min_order_qty IS 'Minimum quantity that must be ordered. 1 = no restriction. Enforced at POS and guest checkout.';
