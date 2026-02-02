# 📋 Implementation Plan: Maa Enterprise Completion

> **Goal:** Achieve 100% enterprise feature parity with Petpooja/Toast
> **Timeline:** 6 Sprints (4-week estimate)
> **Reference:** [Gap Analysis](file:///e:/Code%20and%20Use%20cases/maa/docs/GAP_ANALYSIS.md)

---

## Sprint Overview

| Sprint | Focus | Duration | Hours |
|--------|-------|----------|-------|
| 1 | Operations Critical | 3 days | ~25h |
| 2 | Customer Experience | 3 days | ~25h |
| 3 | Data & Insights | 3 days | ~25h |
| 4 | Infrastructure | 4 days | ~30h |
| 5 | Integrations | 4 days | ~35h |
| 6 | Polish & Multi-Outlet | 5 days | ~45h |

---

## Sprint 1: Operations Critical 🔴

**Goal:** Make KDS real-time and enable basic security

### 1.1 Kitchen Display System Upgrade
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| WebSocket setup (Azure SignalR) | `backend/`, `kds_screen.dart` | backend-specialist | 4h |
| Real-time order push | `billing_screen.dart`, KDS | frontend-specialist | 2h |
| Bump bar (Touch to Complete) | `kds_screen.dart` | mobile-developer | 2h |
| Time-based colors (Green→Red) | `kds_screen.dart` | mobile-developer | 1h |
| Audio alerts for new orders | `kds_screen.dart` | mobile-developer | 1h |

### 1.2 Security Foundation
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| Permission model (void, discount, refund) | `core/models/permission.dart` | backend-specialist | 2h |
| Role-based UI visibility | All screens | mobile-developer | 2h |
| Manager override popup | `billing_screen.dart` | mobile-developer | 2h |
| Audit trail logging | Backend + Local | backend-specialist | 3h |

### 1.3 Core POS Gaps
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| Void/Cancel with reason | `billing_screen.dart` | mobile-developer | 2h |
| Discount coupons (% + Fixed) | `core/models/discount.dart` | mobile-developer | 2h |

**Sprint 1 Verification:**
- [ ] KDS shows orders within 1 second of billing
- [ ] Orders turn yellow after 5min, red after 10min
- [ ] Waiter cannot void items without Manager PIN
- [ ] All voids are logged with reason

---

## Sprint 2: Customer Experience 💚

**Goal:** Complete CRM loop and improve payment flows

### 2.1 CRM Completion
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| Phone prompt before payment | `split_bill_dialog.dart` | mobile-developer | 2h |
| Welcome back message + points | `split_bill_dialog.dart` | mobile-developer | 1h |
| Points redemption in cart | `billing_screen.dart` | mobile-developer | 3h |
| Order history per customer | `customer_provider.dart`, UI | mobile-developer | 3h |

### 2.2 Payment Enhancements
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| Split by Item (drag items) | `split_bill_dialog.dart` | mobile-developer | 4h |
| Partial payments | `split_bill_dialog.dart` | mobile-developer | 3h |
| Refund processing | Backend + UI | backend-specialist | 4h |

### 2.3 Visual Table Layout
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| Floor plan canvas | `features/tables/floor_plan.dart` | mobile-developer | 4h |
| Drag-drop table placement | Admin screen | mobile-developer | 2h |
| Table status colors | `table_view.dart` | mobile-developer | 1h |

**Sprint 2 Verification:**
- [ ] Customer sees "Welcome Back!" with points balance
- [ ] Can redeem 50 points for ₹50 discount
- [ ] Split bill shows drag-drop interface
- [ ] Floor plan shows 20 tables with status colors

---

## Sprint 3: Data & Insights 📊

**Goal:** Give owners visibility into their business

### 3.1 Analytics Backend
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| Daily sales aggregation | `backend/analytics/` | backend-specialist | 3h |
| Item-wise sales query | Backend | backend-specialist | 2h |
| Inventory consumption calc | Backend | backend-specialist | 2h |
| Void/Cancel report | Backend | backend-specialist | 2h |

### 3.2 Analytics UI (Web Dashboard)
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| Sales dashboard page | `web_dashboard/app/` | frontend-specialist | 4h |
| Best/Worst sellers chart | Dashboard | frontend-specialist | 2h |
| Hourly heatmap | Dashboard | frontend-specialist | 3h |
| Export to Excel | Dashboard | frontend-specialist | 2h |

### 3.3 Inventory Reports
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| Low stock report | Backend + Dashboard | backend-specialist | 2h |
| Consumption variance | Dashboard | frontend-specialist | 2h |

**Sprint 3 Verification:**
- [ ] Dashboard shows today's revenue
- [ ] Can see top 5 selling items
- [ ] Leakage report shows all voids
- [ ] Excel export works

---

## Sprint 4: Infrastructure 🛡️

**Goal:** Make the system bulletproof with offline and printing

### 4.1 Complete Offline Mode
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| Drift database setup | `core/local/` | mobile-developer | 4h |
| Local order storage | `core/local/orders_dao.dart` | mobile-developer | 3h |
| Background sync (WorkManager) | `core/services/` | mobile-developer | 4h |
| Conflict resolution | Sync service | mobile-developer | 3h |
| Menu caching | `menu_provider.dart` | mobile-developer | 2h |

### 4.2 Printing System
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| ESC/POS library integration | pubspec + service | mobile-developer | 3h |
| Bill template | `core/services/print_service.dart` | mobile-developer | 2h |
| KOT template | Print service | mobile-developer | 2h |
| Bluetooth printer discovery | Print service | mobile-developer | 3h |
| Print preview dialog | UI | mobile-developer | 2h |

**Sprint 4 Verification:**
- [ ] Turn off WiFi, place 20 orders, turn on WiFi, all sync
- [ ] Bill prints on thermal printer
- [ ] KOT prints in kitchen
- [ ] Bluetooth pairing works

---

## Sprint 5: Integrations 🔗

**Goal:** Connect to the aggregator ecosystem

### 5.1 Zomato Integration
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| Zomato API authentication | `backend/aggregator/` | backend-specialist | 2h |
| Order webhook receiver | Backend | backend-specialist | 3h |
| Order mapping to internal format | Backend | backend-specialist | 3h |
| Push orders to KDS | Backend + Mobile | backend-specialist | 2h |

### 5.2 Swiggy Integration
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| Swiggy API setup | Backend | backend-specialist | 2h |
| Order sync | Backend | backend-specialist | 3h |
| Status push back | Backend | backend-specialist | 2h |

### 5.3 Unified Aggregator View
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| Combined order list | Mobile UI | mobile-developer | 4h |
| Source badge (Zomato/Swiggy/Dine-in) | UI | mobile-developer | 1h |
| Auto-accept toggle | Settings | mobile-developer | 2h |
| Menu price sync | Backend | backend-specialist | 4h |

### 5.4 WhatsApp Notifications
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| Twilio/Gupshup setup | Backend | backend-specialist | 2h |
| Receipt template | Backend | backend-specialist | 2h |
| Send on payment | Backend trigger | backend-specialist | 2h |

**Sprint 5 Verification:**
- [ ] Zomato order appears in POS within 10s
- [ ] Can accept/reject from tablet
- [ ] Customer receives WhatsApp receipt

---

## Sprint 6: Polish & Scale 🚀

**Goal:** Multi-outlet ready and edge cases

### 6.1 Multi-Outlet Foundation
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| Outlet model | Backend + Mobile | backend-specialist | 3h |
| Outlet selector on login | `login_screen.dart` | mobile-developer | 2h |
| Centralized menu (inherit + override) | Backend | backend-specialist | 4h |
| Cross-outlet reporting | Dashboard | frontend-specialist | 4h |
| Stock transfer UI | Admin | mobile-developer | 4h |

### 6.2 Inventory Completion
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| Purchase orders | Admin UI | mobile-developer | 4h |
| Supplier management | Admin UI | mobile-developer | 3h |
| Wastage tracking | Admin UI | mobile-developer | 2h |
| Barcode scanner | Mobile | mobile-developer | 3h |

### 6.3 Staff Management
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| Staff CRUD | Admin | mobile-developer | 3h |
| Shift management | Admin | mobile-developer | 3h |
| Performance metrics | Dashboard | frontend-specialist | 3h |

### 6.4 Final Polish
| Task | File(s) | Agent | Hours |
|------|---------|-------|-------|
| Session timeout | Auth | mobile-developer | 1h |
| Hold/Recall orders | Billing | mobile-developer | 2h |
| Feedback collection (NPS) | Mobile | mobile-developer | 2h |
| Email scheduled reports | Backend | backend-specialist | 3h |

**Sprint 6 Verification:**
- [ ] Login shows outlet selector for multi-outlet staff
- [ ] Can create purchase order for "10 Buns from Supplier X"
- [ ] Reports can be filtered by outlet
- [ ] Session expires after 30 min idle

---

## Agent Assignments Summary

| Agent | Total Hours | Key Areas |
|-------|-------------|-----------|
| mobile-developer | ~95h | Flutter UI, Offline, Printing |
| backend-specialist | ~55h | APIs, WebSocket, Aggregators |
| frontend-specialist | ~35h | Web Dashboard, Analytics |

---

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| Aggregator API delays | Start API applications early (Week 1) |
| Printer compatibility | Test with 3 popular models |
| Offline conflicts | "Server Wins" policy documented |
| WebSocket cost | Use Azure SignalR free tier (100K msg/month) |

---

## Success Criteria

- [ ] All 12 Gap Analysis categories at 90%+
- [ ] Zero critical bugs in production
- [ ] Response time < 200ms for all operations
- [ ] Offline mode handles 5-day outage
- [ ] Multi-outlet ready for 10+ locations
