-- Convert current_stock to decimal to support fractional deductions for loose items
ALTER TABLE stock_items ALTER COLUMN current_stock TYPE DECIMAL(10,3);
ALTER TABLE stock_variants ALTER COLUMN current_stock TYPE DECIMAL(10,3);
