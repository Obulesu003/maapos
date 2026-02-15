# KDS Epic Database Migrations

## Migration Order

Run these migrations in order:

1. `01_multi_tenancy.sql` - Add outlet_id columns and RLS policies (Issue #39)
2. `02_recall_system.sql` - Order events audit table (Issue #40)
3. `03_timer_priority.sql` - Kitchen timer and priority system (Issue #43)
4. `04_batch_operations.sql` - Order comments and batch bump operations (Issue #44)
5. `05_analytics.sql` - Enhanced analytics RPC functions (Issue #45)
6. `06_alert_system.sql` - Alert configs and events (Issue #46)
7. `07_prep_predictions.sql` - Prep time history and predictions (Issue #47 Stream A)
8. `08_staff_management.sql` - Kitchen staff with performance tracking (Issue #47 Stream B)

## How to Run

### Option 1: Supabase Dashboard (Recommended)
1. Go to your Supabase project dashboard
2. Navigate to SQL Editor
3. Copy and paste each migration file in order
4. Click "Run"

### Option 2: Supabase CLI
```bash
# Install Supabase CLI
npm install -g supabase

# Login
supabase login

# Link to your project
supabase link --project-ref your-project-ref

# Run migrations
supabase db push
```

### Option 3: Manual SQL Client
Connect to your Supabase database and execute each file in order.

## Features by Migration

- **01**: Multi-outlet support with outlet_id columns and RLS policies
- **02**: Order recall system with audit logging (order_events table)
- **03**: Auto-rush orders (>20min), priority scoring, TAT targets per station
- **04**: Order comments with @mentions, batch bump operations
- **05**: Comprehensive analytics: efficiency %, hourly trends, station breakdown
- **06**: Configurable alert system: TAT exceeded, low efficiency, queue depth, stuck items
- **07**: Prep time predictions with confidence levels, auto-recording from completions
- **08**: Kitchen staff PIN login, performance views, weekly summaries, leaderboard

## Rollback

Each migration includes a rollback section at the bottom (commented out).
To rollback, uncomment and run the rollback section.
