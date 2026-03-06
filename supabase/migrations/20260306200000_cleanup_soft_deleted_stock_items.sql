-- Clean up soft-deleted stock items that are blocking re-adds due to unique constraints.
-- Previously deleteStockItem() was setting is_active=false instead of hard-deleting,
-- leaving ghost rows that cause duplicate errors when re-adding the same product.

-- First, delete dependent records for soft-deleted items
DELETE FROM inventory_transactions
WHERE stock_item_id IN (
  SELECT id FROM stock_items WHERE is_active = false
);

DELETE FROM stock_variants
WHERE stock_item_id IN (
  SELECT id FROM stock_items WHERE is_active = false
);

-- Now hard-delete the soft-deleted stock items
DELETE FROM stock_items WHERE is_active = false;
