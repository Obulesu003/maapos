# KDS Database Schema

## Overview

This document describes the database schema for the Kitchen Display System (KDS), including the new tables and updated columns added to support kitchen station management and order routing.

## Tables

### 1. kitchen_stations

Defines kitchen stations (e.g., Grill, Fryer, Salad, Expo) with properties for display and workflow management.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| outlet_id | uuid | Foreign key to outlets |
| name | varchar(50) | Station name (e.g., "Grill", "Fryer") |
| emoji | varchar(10) | Display emoji (e.g., 🔥, 🍟) |
| display_order | integer | Sort order for display |
| is_active | boolean | Whether station is active |
| target_tat_minutes | integer | Target turnaround time in minutes |
| created_at | timestamp | Creation timestamp |
| updated_at | timestamp | Last update timestamp |

**Indexes:**
- `kitchen_stations_outlet_id_idx` on `outlet_id`

**Default Stations:**
1. Grill (🔥) - 15 min TAT
2. Fryer (🍟) - 10 min TAT
3. Salad (🥗) - 5 min TAT
4. Drinks (🍹) - 3 min TAT
5. Expo (✅) - 2 min TAT

### 2. product_stations

Many-to-many junction table mapping products to kitchen stations. Each product can be assigned to multiple stations.

| Column | Type | Description |
|--------|------|-------------|
| product_id | uuid | Foreign key to products |
| station_id | uuid | Foreign key to kitchen_stations |

**Primary Key:** Composite key on (product_id, station_id)

**Indexes:**
- `product_stations_product_id_idx` on `product_id`
- `product_stations_station_id_idx` on `station_id`

**Cascade Deletes:** Both foreign keys cascade on delete

### 3. order_items (Updated)

Enhanced to track KDS-specific state for each order item.

**New Columns:**

| Column | Type | Default | Description |
|--------|------|---------|-------------|
| station_id | uuid | null | Foreign key to kitchen_stations - which station handles this item |
| kds_status | varchar(20) | 'pending' | Item-level KDS status |
| started_at | timestamp | null | When preparation started |
| bumped_at | timestamp | null | When item was bumped/completed |
| recalled_at | timestamp | null | When item was recalled (if applicable) |

**KDS Status Values:**
- `pending` - Item waiting to be prepared
- `in-progress` - Item currently being prepared
- `ready` - Item ready for serving
- `bumped` - Item completed and removed from KDS

**New Index:**
- `order_items_station_id_idx` on `station_id`

## Migration

### Generated Migration File
`backend/drizzle/0003_sturdy_morph.sql`

```sql
ALTER TABLE "order_items" ADD COLUMN "kds_status" varchar(20) DEFAULT 'pending';
ALTER TABLE "order_items" ADD COLUMN "started_at" timestamp;
ALTER TABLE "order_items" ADD COLUMN "recalled_at" timestamp;
CREATE INDEX IF NOT EXISTS "order_items_station_id_idx" ON "order_items" ("station_id");
```

### Running the Migration

```bash
cd backend
npm run migrate
```

This will apply the schema changes to your database using Drizzle Kit.

## Seeding Default Data

### Seed Kitchen Stations

```bash
cd backend
npm run seed:kds
```

This creates 5 default kitchen stations (Grill, Fryer, Salad, Drinks, Expo) with appropriate emojis, display order, and TAT settings.

## Relations

```
outlets (1) ─── (many) kitchen_stations
products (many) ─── (many) kitchen_stations [through product_stations]
kitchen_stations (1) ─── (many) order_items
orders (1) ─── (many) order_items
```

## Workflow Example

1. **Setup Phase:**
   - Admin creates kitchen stations (or uses seed data)
   - Admin assigns products to stations via product_stations table

2. **Order Creation:**
   - POS creates order with order_items
   - Each order_item gets assigned a `station_id` based on product_stations mapping
   - `kds_status` defaults to 'pending'

3. **Kitchen Workflow:**
   - KDS displays items filtered by station
   - Chef starts item → `kds_status` = 'in-progress', `started_at` = now
   - Chef marks ready → `kds_status` = 'ready'
   - Expo bumps item → `kds_status` = 'bumped', `bumped_at` = now

4. **Recall (Optional):**
   - If item needs to be recalled → `recalled_at` = now, `kds_status` = 'pending'

## Query Examples

### Get all pending items for a station
```typescript
const pendingItems = await db
  .select()
  .from(orderItems)
  .where(
    and(
      eq(orderItems.stationId, stationId),
      eq(orderItems.kdsStatus, 'pending')
    )
  )
  .orderBy(orderItems.createdAt);
```

### Get station workload
```typescript
const workload = await db
  .select({
    status: orderItems.kdsStatus,
    count: count()
  })
  .from(orderItems)
  .where(eq(orderItems.stationId, stationId))
  .groupBy(orderItems.kdsStatus);
```

### Assign product to station
```typescript
await db.insert(productStations).values({
  productId: '...',
  stationId: '...'
});
```

## Testing

Verify the migration was successful:

```bash
cd backend
npx ts-node src/scripts/test-db.ts
```

Check that:
- `kitchen_stations` table exists
- `product_stations` table exists
- `order_items` has new columns: `kds_status`, `started_at`, `recalled_at`
- Indexes are created properly

## Next Steps

After completing this database schema:
1. Build Socket.IO server to emit real-time KDS events
2. Create REST API endpoints for KDS operations
3. Build KDS frontend page with real-time updates
4. Implement station admin UI for product-station assignments
