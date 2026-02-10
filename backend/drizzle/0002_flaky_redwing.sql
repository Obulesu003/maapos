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
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "product_stations" (
	"product_id" uuid NOT NULL,
	"station_id" uuid NOT NULL,
	CONSTRAINT "product_stations_product_id_station_id_pk" PRIMARY KEY("product_id","station_id")
);
--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "station_id" uuid;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "bumped_at" timestamp;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "kitchen_stations" ADD CONSTRAINT "kitchen_stations_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "product_stations" ADD CONSTRAINT "product_stations_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "product_stations" ADD CONSTRAINT "product_stations_station_id_kitchen_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."kitchen_stations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "kitchen_stations_outlet_id_idx" ON "kitchen_stations" ("outlet_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "product_stations_product_id_idx" ON "product_stations" ("product_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "product_stations_station_id_idx" ON "product_stations" ("station_id");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "order_items" ADD CONSTRAINT "order_items_station_id_kitchen_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."kitchen_stations"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
-- Seed default kitchen stations for each outlet (idempotent)
INSERT INTO "kitchen_stations" ("id", "outlet_id", "name", "emoji", "display_order", "is_active", "target_tat_minutes")
SELECT
  gen_random_uuid(),
  o."id",
  s."name",
  s."emoji",
  s."display_order",
  true,
  10
FROM "outlets" o
CROSS JOIN (
  VALUES
    ('Hot Kitchen', '🔥', 1),
    ('Cold Kitchen', '❄️', 2),
    ('Bar', '🍹', 3),
    ('Prep', '🥗', 4)
) AS s("name", "emoji", "display_order")
WHERE NOT EXISTS (
  SELECT 1 FROM "kitchen_stations" ks
  WHERE ks."outlet_id" = o."id" AND ks."name" = s."name"
);
--> statement-breakpoint
-- Map existing product kitchenStation varchar values to product_stations junction entries
INSERT INTO "product_stations" ("product_id", "station_id")
SELECT p."id", ks."id"
FROM "products" p
JOIN "kitchen_stations" ks ON ks."outlet_id" = p."outlet_id"
WHERE (
  (p."kitchen_station" = 'hot' AND ks."name" = 'Hot Kitchen') OR
  (p."kitchen_station" = 'cold' AND ks."name" = 'Cold Kitchen') OR
  (p."kitchen_station" = 'bar' AND ks."name" = 'Bar') OR
  (p."kitchen_station" = 'prep' AND ks."name" = 'Prep')
)
ON CONFLICT DO NOTHING;
