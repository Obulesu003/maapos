-- ============================================
-- COMPLETE KDS Migration for Supabase
-- Run ALL of this in Supabase SQL Editor
-- ============================================

-- ============================================
-- PART 1: Migration 0002 (Tables & station_id)
-- ============================================

-- Create kitchen_stations table
CREATE TABLE IF NOT EXISTS "kitchen_stations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"outlet_id" uuid,
	"name" varchar(50) NOT NULL,
	"emoji" varchar(10),
	"display_order" integer DEFAULT 0,
	"is_active" boolean DEFAULT true,
	"target_tat_minutes" integer DEFAULT 10,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);

-- Create product_stations junction table
CREATE TABLE IF NOT EXISTS "product_stations" (
	"product_id" uuid NOT NULL,
	"station_id" uuid NOT NULL,
	CONSTRAINT "product_stations_product_id_station_id_pk" PRIMARY KEY("product_id","station_id")
);

-- Add station_id and bumped_at to order_items
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "station_id" uuid;
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "bumped_at" timestamp;

-- Add foreign key constraints
DO $$ BEGIN
 ALTER TABLE "kitchen_stations" ADD CONSTRAINT "kitchen_stations_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "product_stations" ADD CONSTRAINT "product_stations_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "product_stations" ADD CONSTRAINT "product_stations_station_id_kitchen_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."kitchen_stations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "order_items" ADD CONSTRAINT "order_items_station_id_kitchen_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."kitchen_stations"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

-- Create indexes
CREATE INDEX IF NOT EXISTS "kitchen_stations_outlet_id_idx" ON "kitchen_stations" ("outlet_id");
CREATE INDEX IF NOT EXISTS "product_stations_product_id_idx" ON "product_stations" ("product_id");
CREATE INDEX IF NOT EXISTS "product_stations_station_id_idx" ON "product_stations" ("station_id");

-- ============================================
-- PART 2: Migration 0003 (KDS Status Fields)
-- ============================================

ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "kds_status" varchar(20) DEFAULT 'pending';
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "started_at" timestamp;
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "recalled_at" timestamp;
CREATE INDEX IF NOT EXISTS "order_items_station_id_idx" ON "order_items" ("station_id");

-- ============================================
-- PART 3: Seed Default Kitchen Stations
-- ============================================

-- Insert 5 default stations for the main outlet
INSERT INTO "kitchen_stations" (
  "id",
  "outlet_id",
  "name",
  "emoji",
  "display_order",
  "target_tat_minutes",
  "is_active",
  "created_at",
  "updated_at"
) VALUES
  (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    '11111111-1111-1111-1111-111111111111',
    'Grill',
    '🔥',
    1,
    15,
    true,
    NOW(),
    NOW()
  ),
  (
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    '11111111-1111-1111-1111-111111111111',
    'Fryer',
    '🍟',
    2,
    10,
    true,
    NOW(),
    NOW()
  ),
  (
    'cccccccc-cccc-cccc-cccc-cccccccccccc',
    '11111111-1111-1111-1111-111111111111',
    'Salad',
    '🥗',
    3,
    5,
    true,
    NOW(),
    NOW()
  ),
  (
    'dddddddd-dddd-dddd-dddd-dddddddddddd',
    '11111111-1111-1111-1111-111111111111',
    'Drinks',
    '🍹',
    4,
    3,
    true,
    NOW(),
    NOW()
  ),
  (
    'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
    '11111111-1111-1111-1111-111111111111',
    'Expo',
    '✅',
    5,
    2,
    true,
    NOW(),
    NOW()
  )
ON CONFLICT ("id") DO NOTHING;

-- ============================================
-- VERIFICATION QUERIES
-- ============================================

-- Verify kitchen_stations
SELECT 'Kitchen Stations:' as check;
SELECT "id", "name", "emoji", "display_order", "target_tat_minutes"
FROM "kitchen_stations"
ORDER BY "display_order";

-- Verify order_items columns
SELECT 'Order Items Columns:' as check;
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'order_items'
  AND column_name IN ('station_id', 'kds_status', 'started_at', 'bumped_at', 'recalled_at')
ORDER BY column_name;

-- Verify indexes
SELECT 'Indexes on order_items:' as check;
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'order_items'
  AND indexname LIKE '%station%';
