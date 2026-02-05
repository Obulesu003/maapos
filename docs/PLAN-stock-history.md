# Stock History Management System - Implementation Plan

## Overview
A comprehensive stock tracking and analytics system that provides complete visibility into inventory movements, usage patterns, and business insights.

---

## Phase 1: Database Schema Enhancement

### New Tables Required

#### `stock_history` (Main History Table)
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| stock_item_id | UUID | FK to stock_items |
| variant_id | UUID | FK to stock_variants (nullable) |
| action_type | TEXT | 'sale', 'restock', 'wastage', 'adjustment', 'transfer' |
| quantity_before | NUMERIC | Stock before action |
| quantity_after | NUMERIC | Stock after action |
| quantity_change | NUMERIC | Delta (+/-) |
| unit_cost | NUMERIC | Cost at time of action |
| unit_price | NUMERIC | Sell price at time of action |
| staff_id | UUID | Who performed action |
| order_id | UUID | Linked order (if sale) |
| notes | TEXT | Reason/comments |
| created_at | TIMESTAMP | When it happened |

#### `price_history` (Price Change Tracking)
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| stock_item_id | UUID | FK to stock_items |
| old_cost_price | NUMERIC | Previous cost |
| new_cost_price | NUMERIC | New cost |
| old_sell_price | NUMERIC | Previous sell |
| new_sell_price | NUMERIC | New sell |
| changed_by | UUID | Staff who changed |
| created_at | TIMESTAMP | When changed |

#### `stock_alerts` (Alert Configuration)
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| stock_item_id | UUID | FK to stock_items |
| alert_type | TEXT | 'low_stock', 'no_movement', 'expiry' |
| threshold | NUMERIC | Trigger value |
| is_active | BOOLEAN | Alert enabled |

---

## Phase 2: Backend API Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/stock-history` | GET | Fetch history with filters |
| `/api/stock-history/summary` | GET | Aggregated insights |
| `/api/stock-alerts` | GET/POST | Manage alerts |
| `/api/stock-reports/export` | GET | PDF/Excel export |

---

## Phase 3: Frontend - Stock History Dashboard

### 3.1 Main Dashboard (`/admin/stock-history`)

**Summary Cards:**
- Total Stock Value (Cost)
- Total Stock Value (Retail)
- Potential Profit
- Items Below Min Stock
- Slow-Moving Items Count

**Charts:**
1. **Consumption Trend** (Line Chart) - Daily/Weekly/Monthly usage
2. **Top Sellers** (Bar Chart) - Best performing items
3. **Category Distribution** (Pie Chart) - Stock by category
4. **Time-of-Day Sales** (Heat Map) - When items sell most

### 3.2 Detailed History Table

**Columns:**
- Date/Time
- Item Name
- Variant
- Action Type (color-coded badges)
- Quantity Change (+/-)
- Stock After
- Staff Name
- Linked Order
- Notes

**Filters:**
- Date Range
- Item/Category
- Action Type
- Staff
- Search

### 3.3 Item Deep Dive (Click on item)

- Full movement history
- Price change log
- Profit analysis (Cost vs Sell over time)
- Variant breakdown
- Staff who sold most of this item
- Peak selling hours

---

## Phase 4: Alerts System

### Alert Types:
1. **Low Stock** - When stock falls below minimum
2. **No Movement** - Items not sold in X days
3. **Price Margin Alert** - If margin drops below threshold
4. **Restock Reminder** - Based on consumption rate

### Notification Methods:
- In-app badge (header bell icon)
- Dashboard widget
- Optional: Email digest (future)

---

## Phase 5: Reports & Export

### Available Reports:
1. **Daily Summary** - All movements for a day
2. **Item Performance** - Sales/margins per item
3. **Staff Performance** - Who sold what
4. **Wastage Report** - Losses and adjustments
5. **Restock Forecast** - Predicted reorder dates

### Export Formats:
- PDF (Printable)
- Excel (Editable)
- CSV (Data)

---

## File Structure

```
apps/web_dashboard/app/
├── admin/
│   └── stock-history/
│       ├── page.tsx           # Main dashboard
│       ├── components/
│       │   ├── SummaryCards.tsx
│       │   ├── ConsumptionChart.tsx
│       │   ├── TopSellersChart.tsx
│       │   ├── HistoryTable.tsx
│       │   ├── ItemDetailModal.tsx
│       │   └── AlertsWidget.tsx
│       └── hooks/
│           └── useStockHistory.ts
└── lib/
    └── api.ts                  # Add new endpoints
```

---

## Implementation Order

| Step | Task | Effort |
|------|------|--------|
| 1 | Create DB tables (`stock_history`, `price_history`, `stock_alerts`) | 1 hour |
| 2 | Add DB triggers to auto-log all stock changes | 1 hour |
| 3 | Create API endpoints | 2 hours |
| 4 | Build Summary Cards component | 1 hour |
| 5 | Build Charts (Consumption, Top Sellers) | 2 hours |
| 6 | Build History Table with filters | 2 hours |
| 7 | Build Item Detail Modal | 1 hour |
| 8 | Add Alerts system | 2 hours |
| 9 | Add Export functionality | 1 hour |
| 10 | Testing & Polish | 1 hour |

**Total Estimated: ~14 hours**

---

## Verification Checklist

- [ ] All stock changes logged automatically
- [ ] Dashboard shows accurate insights
- [ ] Charts render correctly
- [ ] Filters work on history table
- [ ] Alerts trigger at thresholds
- [ ] Export produces valid files
- [ ] Performance tested with large dataset

---

## Next Steps

Run `/create stock-history` to begin implementation.
