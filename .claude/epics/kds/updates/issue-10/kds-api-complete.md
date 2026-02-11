# Issue #10: KDS REST API - COMPLETE

## Summary

Complete REST API for Kitchen Display System operations including order management, bump/recall workflows, allday aggregation, metrics, and station CRUD.

## Implementation Details

**File:** `backend/src/routes/kds.ts` (644 lines)

### Order Endpoints ✅

**GET `/api/kds/orders`** - Get active orders for station

- Filters by `outlet`, `station`, `status` (query params)
- Returns orders with items matching KDS statuses (pending, in-progress, ready)
- Supports station filtering by name or station ID
- Rush orders prioritized (notes containing "rush")
- Sorted by creation time (oldest first)

```typescript
// Example: GET /api/kds/orders?station=Grill&status=pending,in-progress
```

**PATCH `/api/kds/orders/:orderId/items/:itemId`** - Update item status

- Updates `kotStatus` and/or `kdsStatus`
- Sets `startedAt` when status = `in-progress`
- Sets `bumpedAt` when status = `bumped` or `ready`
- Emits `kds:item_update` Socket.IO event
- Auto-completes order when all items bumped

### Bump & Recall ✅

**PATCH `/api/kds/orders/:orderId/bump?station={name}`** - Bump all items at station

- Bumps all non-ready items for the station
- Sets `kdsStatus=bumped`, `kotStatus=ready`, `bumpedAt=now`
- Uses transaction for atomicity
- Emits events for each item
- Auto-completes order if all stations done

**POST `/api/kds/orders/:orderId/recall`** - Recall bumped items

- Recalls items bumped within last 15 minutes
- Optional station filter in body
- Resets `kotStatus=pending`, `kdsStatus=pending`, `bumpedAt=null`
- Sets `recalledAt` timestamp
- Reverts order status from `ready` to `active`
- Emits `kds:item_update` events

### Allday View ✅

**GET `/api/kds/allday`** - Aggregate item counts for date

- Groups items by `productName` and `kitchenStation`
- Sums quantities across all orders
- Filterable by `station`, `date` (defaults to today)
- Sorted by total quantity (descending)

```json
[
  {
    "productName": "Chicken Burger",
    "totalQuantity": 15,
    "kitchenStation": "Grill"
  },
  {
    "productName": "Fries",
    "totalQuantity": 28,
    "kitchenStation": "Fryer"
  }
]
```

### Metrics ✅

**GET `/api/kds/metrics`** - Performance metrics

- **Average TAT per station** (turnaround time in minutes)
- **Item count** per station in time window
- **Top 10 slowest items** with TAT breakdown
- Filterable by `station`, `window` (default 60 minutes)

```json
{
  "avgTat": [
    {
      "kitchenStation": "Grill",
      "avgTatMinutes": 12.5,
      "itemCount": 42
    }
  ],
  "slowestItems": [
    {
      "productName": "Grilled Chicken",
      "kitchenStation": "Grill",
      "tatMinutes": 18.3,
      "orderId": "..."
    }
  ]
}
```

### Station CRUD ✅

**GET `/api/kds/stations`** - List stations
- Returns all stations for outlet
- Ordered by `displayOrder`

**POST `/api/kds/stations`** (Admin only) - Create station
- Validates input with Zod schema
- Sets defaults (displayOrder=0, isActive=true, targetTatMinutes=10)
- Emits `kds:station_update` event

**PUT `/api/kds/stations/:id`** (Admin only) - Update station
- Partial updates supported
- Updates `updatedAt` timestamp
- Emits `kds:station_update` event

**DELETE `/api/kds/stations/:id`** (Admin only) - Soft delete
- Sets `isActive=false`
- Emits `kds:station_update` event

## Acceptance Criteria Status

- [x] All endpoints return proper JSON responses with consistent format
- [x] Authentication required on all endpoints (JWT middleware)
- [x] Bump and recall operations emit Socket.IO events to relevant rooms
- [x] Allday aggregation is accurate and performant (SQL GROUP BY)
- [x] Metrics calculations use efficient database queries (aggregates)
- [x] Station CRUD validates input (Zod schemas) and handles conflicts
- [x] Error responses include meaningful messages
- [x] API routes documented with acceptance criteria met

## Files Modified

1. `backend/src/routes/kds.ts` - Complete KDS REST API implementation (updated with `kdsStatus` support)

## Code Quality

- **Validation:** Zod schemas for all inputs
- **Security:** JWT authentication on all routes
- **Error Handling:** Try-catch with descriptive errors
- **Real-time:** Socket.IO events after mutations
- **Database:** Efficient queries with indexes
- **Transactions:** Atomic bump operations
- **Type Safety:** TypeScript with Drizzle ORM

## API Documentation Summary

| Endpoint | Method | Auth | Purpose |
|----------|--------|------|---------|
| `/api/kds/orders` | GET | captain+ | Get active orders for station |
| `/api/kds/orders/:id/items/:itemId` | PATCH | captain+ | Update item status |
| `/api/kds/orders/:id/bump` | PATCH | captain+ | Bump all items at station |
| `/api/kds/orders/:id/recall` | POST | captain+ | Recall bumped items |
| `/api/kds/allday` | GET | captain+ | Aggregate item counts |
| `/api/kds/metrics` | GET | captain+ | Performance metrics |
| `/api/kds/stations` | GET | captain+ | List stations |
| `/api/kds/stations` | POST | admin | Create station |
| `/api/kds/stations/:id` | PUT | admin | Update station |
| `/api/kds/stations/:id` | DELETE | admin | Deactivate station |

## Testing

### Example API Calls

```bash
# Get active orders for Grill station
GET /api/kds/orders?station=Grill&status=pending,in-progress
Authorization: Bearer <JWT>

# Start preparing an item
PATCH /api/kds/orders/{orderId}/items/{itemId}
Content-Type: application/json
{ "kdsStatus": "in-progress" }

# Bump all items for Grill
PATCH /api/kds/orders/{orderId}/bump?station=Grill

# Recall order within 15 min
POST /api/kds/orders/{orderId}/recall
{ "station": "Grill" }

# Get allday summary
GET /api/kds/allday?station=Grill&date=2026-02-11

# Get metrics
GET /api/kds/metrics?station=Grill&window=120
```

## Next Steps

This API now supports:
- **Issue #2**: Frontend Socket.IO (can listen to events)
- **Issue #3**: KDS page rebuild (full API available)
- **Issue #4**: Station admin UI (CRUD endpoints ready)
- **Issue #7**: POS integration (order creation triggers events)
