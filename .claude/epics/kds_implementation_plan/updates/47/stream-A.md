---
issue: 47
stream: Prep Time Predictions
agent: general-purpose
started: 2026-02-15T13:51:13Z
status: completed
completed: 2026-02-15T13:58:10Z
---

# Stream A: Prep Time Predictions

## Scope
- Historical prep time data collection
- Average-based prediction model
- "Ready by HH:MM" display
- Optional: ML model with TensorFlow.js

## Completed Deliverables

### 1. Database Migration
**Created:** `apps/web_dashboard/migrations/add_prep_time_history.sql`
- `prep_time_history` table with product_id, station_id, prep_seconds, quantity
- Indexes for fast lookups (product+station, created_at, station)
- `get_prep_time_estimate()` RPC function with confidence levels
- Auto-recording trigger on order_items status changes
- RLS policies and permissions

### 2. Prediction Logic
**Created:** `apps/web_dashboard/app/lib/prep-predictions.ts`
- `getPrepTimeEstimate()` - Get estimate with confidence (high/medium/low/none)
- `getPrepTimeEstimateByStationName()` - Helper for name-based lookup
- `calculateReadyByTime()` - Convert estimate to HH:MM format
- `getReadyByColor()` - Color coding (green/yellow/red) based on urgency
- `getBatchPrepTimeEstimates()` - Batch processing for multiple items
- `recordPrepTime()` - Manual fallback for recording
- Uses historical averages from last 30 days or 50 samples
- Fallback to station default TAT (15 min) when insufficient data

### 3. Type Definitions
**Updated:** `apps/web_dashboard/types/kds.ts`
- Added `productId`, `stationId`, `startedAt` to KdsOrderItem
- Added `estimatedPrepSeconds` and `readyByTime` fields
- Extended interface for prep time prediction support

### 4. UI Updates
**Updated:** `apps/web_dashboard/app/components/kds/KdsOrderCard.tsx`
- Added "Ready by HH:MM" badge display in header
- Color-coded badges: green (>5min), yellow (<5min), red (overdue)
- Auto-calculates from longest prep time item in order
- Only shows for active orders (hides when ready/served)
- Responsive styling with Tailwind CSS

### 5. API Integration
**Updated:** `apps/web_dashboard/app/lib/api.ts`
- Enriched `getKdsOrders()` with prep time predictions
- Added station ID lookup mapping
- Parallel estimation calls for all pending/preparing items
- Graceful fallback on estimation errors
- Includes product_id and station_id in order items

## Implementation Notes

### Prediction Algorithm
- Uses simple average-based model (no complex ML needed)
- Considers quantity multiplier for prep time
- Requires minimum 3 samples for predictions (confidence: low)
- High confidence at 10+ samples, medium at 5+ samples
- Automatic data collection via database trigger

### Performance
- Station lookup cached in memory during order fetch
- Predictions run in parallel for all items
- Non-blocking: failures don't break order display
- Lightweight RPC calls to database

### Future Enhancements (Optional)
- TensorFlow.js ML model for pattern detection (skipped - averages work well)
- Time-of-day adjustments (peak vs off-peak)
- Cook skill level factors
- Rush order priority adjustments

## Testing Recommendations
1. Run migration: `add_prep_time_history.sql`
2. Complete a few orders to build historical data
3. Check prep_time_history table for records
4. Verify "Ready by" badges appear on active orders
5. Test color changes as time progresses
6. Validate fallback to 15min default for new items
