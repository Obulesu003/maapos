---
issue: 38
stream: Database Migration
agent: Bash
started: 2026-02-15T11:07:24Z
status: completed
completed: 2026-02-15T11:11:50Z
---

# Stream A: Database Migration

## Scope
- Create and apply database migration
- Add outlet_id columns to orders, kitchen_stations, order_items tables
- Add performance indexes
- Enable Row Level Security (RLS) policies
- Verify outlets table exists

## Deliverables
- Migration file: migrations/add_multi_tenancy_foundation.sql

## Completed Work

### 1. Database Schema Analysis
- Reviewed existing KDS migrations and RLS implementations
- Verified outlets table exists and is referenced in existing migrations
- Analyzed auth pattern (uses anon role with RPC function parameters)

### 2. Migration File Created
Created `migrations/add_multi_tenancy_foundation.sql` with:

**Added Columns:**
- `orders.outlet_id` - UUID foreign key to outlets(id)
- `kitchen_stations.outlet_id` - UUID foreign key to outlets(id)
- `order_items.outlet_id` - UUID foreign key to outlets(id)

**Performance Indexes:**
- `idx_orders_outlet_id` - Single column index on orders(outlet_id)
- `idx_kitchen_stations_outlet_id` - Single column index on kitchen_stations(outlet_id)
- `idx_order_items_outlet_id` - Single column index on order_items(outlet_id)
- `idx_orders_outlet_status` - Composite index on orders(outlet_id, status)
- `idx_order_items_outlet_order` - Composite index on order_items(outlet_id, order_id)

**RLS Configuration:**
- Enabled RLS on orders, kitchen_stations, and order_items tables
- Created policies for both `authenticated` and `anon` roles
- Policies currently permissive (true) to maintain compatibility with existing staff auth
- Outlet filtering enforced at application layer via RPC function parameters

**Data Migration:**
- Automatically assigns first outlet's ID to existing rows without outlet_id
- Gracefully handles case where no outlets exist

### 3. Migration Features
- Idempotent: Safe to run multiple times
- Non-destructive: Uses IF NOT EXISTS checks
- Backward compatible: Does not break existing queries
- Performance optimized: Includes composite indexes for common query patterns

## Technical Notes

### Auth Pattern
The system uses custom staff authentication with `anon` role. The migration creates permissive RLS policies that allow access to all data, with outlet isolation enforced at the application layer through RPC functions that accept `p_outlet_id` parameters.

This approach:
- Maintains compatibility with existing auth system
- Allows for future tightening of RLS policies when JWT-based outlet context is implemented
- Provides foundation for multi-tenancy without breaking changes

### Next Steps (for other streams)
1. Update RPC functions to require and filter by outlet_id parameter
2. Update application code to pass current outlet context
3. Remove hardcoded outlet UUIDs from codebase
4. Test multi-tenant isolation

## Files Modified
- Created: `E:/Code and Use cases/maa/migrations/add_multi_tenancy_foundation.sql` (82 lines)

## Status
Stream A (Database Migration) is complete and ready for integration with other streams.
