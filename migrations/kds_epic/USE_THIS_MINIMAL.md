# ✅ MINIMAL MIGRATION (Safe for Existing Data)

## What This Does

**ONLY ADDS NEW FEATURES** - Does NOT modify existing data!

### What Gets Added:
1. ✅ **6 New Tables:**
   - `order_events` - For order recall
   - `order_comments` - For team communication
   - `alert_configs` - Alert settings
   - `alert_events` - Alert history
   - `prep_time_history` - Time tracking
   - `kitchen_staff` - Staff management

2. ✅ **4 New Columns** (only if they don't exist):
   - `orders.priority_score` - For sorting
   - `orders.is_rush` - Rush flag
   - `kitchen_stations.target_tat_minutes` - TAT targets
   - `order_items.prepared_by_staff_id` - Staff tracking

3. ✅ **5 RPC Functions:**
   - `get_kds_history()` - Order recall history
   - `recall_kds_order()` - Recall orders
   - `toggle_order_rush()` - Rush toggle
   - `verify_kitchen_staff_pin()` - Staff login
   - `get_prep_time_estimate()` - Prep predictions

### What Does NOT Change:
- ❌ Existing orders data
- ❌ Existing order_items data
- ❌ Existing RLS policies
- ❌ Existing tables structure
- ❌ Any current data

## How to Run

### 1. Open Supabase SQL Editor
https://app.supabase.com/project/YOUR_PROJECT/sql

### 2. Copy This File
```
migrations/kds_epic/MINIMAL_MIGRATION.sql
```

### 3. Paste & Run
- Paste the entire file
- Click "Run"
- Wait ~10 seconds

### 4. Verify
Run this to check:
```sql
SELECT table_name
FROM information_schema.tables
WHERE table_name IN (
  'order_events',
  'order_comments',
  'alert_configs',
  'prep_time_history',
  'kitchen_staff'
);
```

Should return 5-6 tables.

## Safe to Run Multiple Times

- Uses `CREATE TABLE IF NOT EXISTS`
- Uses `DO $$ BEGIN IF NOT EXISTS` for columns
- Won't duplicate data
- Won't break existing features

## After Migration

Your existing app continues working PLUS you get:
- Order recall feature
- Staff login
- Prep time predictions
- Alert system
- Order comments

All without touching your existing orders!
