ALTER TABLE "order_items" ADD COLUMN "kds_status" varchar(20) DEFAULT 'pending';--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "started_at" timestamp;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "recalled_at" timestamp;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "order_items_station_id_idx" ON "order_items" ("station_id");