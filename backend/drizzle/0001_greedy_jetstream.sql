ALTER TABLE "ingredients" ALTER COLUMN "current_stock" SET DATA TYPE integer;--> statement-breakpoint
ALTER TABLE "ingredients" ALTER COLUMN "current_stock" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "stock_items" ALTER COLUMN "current_stock" SET DATA TYPE integer;--> statement-breakpoint
ALTER TABLE "stock_items" ALTER COLUMN "current_stock" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "stock_variants" ALTER COLUMN "current_stock" SET DATA TYPE integer;--> statement-breakpoint
ALTER TABLE "stock_variants" ALTER COLUMN "current_stock" SET DEFAULT 0;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "categories_outlet_id_idx" ON "categories" ("outlet_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "customers_phone_idx" ON "customers" ("phone");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "order_items_order_id_idx" ON "order_items" ("order_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "orders_outlet_id_created_at_idx" ON "orders" ("outlet_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "products_outlet_id_idx" ON "products" ("outlet_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "staff_phone_idx" ON "staff" ("phone");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "stock_items_outlet_id_idx" ON "stock_items" ("outlet_id");