---
name: addons-and-khata-book
description: Add-on modifier management UI and Khata Book credit/borrow system with WhatsApp integration
status: backlog
created: 2026-02-15T22:43:36Z
---

# PRD: Add-ons Management & Khata Book (Credit/Borrow System)

## Executive Summary

Two interconnected enhancements to the POS system:

1. **Add-ons Management UI** — Admin interface for restaurant owners to create modifier groups (e.g., "Extra Toppings"), add options (extra patty ₹40, extra cheese ₹20), and assign them to products. The DB schema (`modifier_groups`, `modifier_options`, `product_modifiers`) and POS-side `ModifierDialog` already exist — this PRD covers the missing management/admin layer.

2. **Khata Book (Credit/Borrow System)** — A digital credit ledger where customers can take food on credit. Tracks borrowings per customer with credit limits, partial payments, WhatsApp Business API reminders, automated follow-ups, and settlement marking. Adds "Borrow/Udhar" as a payment method in the POS.

## Problem Statement

**Add-ons**: The modifier infrastructure exists in the database but there is no way for restaurant owners to manage it. They cannot create add-on groups, set prices, or assign them to menu items without direct database access. This means the existing ModifierDialog in the POS never shows add-ons because no data is populated.

**Khata Book**: Many Indian restaurants operate an informal credit system ("khata" / "udhar") where regular customers take food on credit and pay later. Currently this is tracked on paper or mentally, leading to lost revenue, disputes, and no follow-up mechanism. The system needs to be digitized with proper tracking, limits, and automated WhatsApp reminders.

## User Stories

### Add-ons Management

**US-1: Create Modifier Group**
As a restaurant owner, I want to create modifier groups (e.g., "Extra Toppings", "Sauce Options", "Size Upgrade") with min/max selection rules so that I can organize add-ons logically.
- Acceptance: Can create group with name, min_select (0 = optional, 1 = required), max_select
- Acceptance: Groups are outlet-scoped

**US-2: Add Modifier Options**
As a restaurant owner, I want to add options to a group (e.g., "Extra Patty ₹40", "Extra Cheese ₹20", "Extra Egg ₹15", "Extra Mayo ₹10") with individual prices.
- Acceptance: Each option has name, price, sort_order, is_available toggle
- Acceptance: Can reorder options via drag or sort number

**US-3: Assign Groups to Products**
As a restaurant owner, I want to assign modifier groups to specific products so that only relevant add-ons appear (e.g., "Extra Toppings" only shows for burgers, not drinks).
- Acceptance: Can assign multiple groups to one product
- Acceptance: Can assign one group to multiple products (bulk assign)
- Acceptance: Assignment reflected immediately in POS ModifierDialog

**US-4: Toggle Availability**
As a restaurant owner, I want to mark specific add-on options as unavailable (e.g., "Extra Egg" out of stock) without deleting them.
- Acceptance: Unavailable options don't show in POS
- Acceptance: Can re-enable anytime

### Khata Book (Credit System)

**US-5: Enable Credit for Customer**
As a restaurant owner/manager, I want to set a credit limit for a customer so they can take food on credit up to that amount.
- Acceptance: Credit limit stored per customer (default: ₹0 = no credit)
- Acceptance: Only owner/manager can set/change credit limits

**US-6: Pay via Borrow/Udhar**
As a POS cashier, I want to select "Borrow" as a payment method during checkout so the order is completed but payment is deferred.
- Acceptance: Customer must be selected (linked to order)
- Acceptance: System checks credit limit — blocks if outstanding + new order exceeds limit
- Acceptance: Order marked as payment_status = 'credit'
- Acceptance: Creates a khata entry with amount, date, order reference

**US-7: View Customer Credit Ledger**
As a restaurant owner, I want to see a customer's full credit history — what they borrowed, what they paid, and the running balance.
- Acceptance: Ledger shows date, type (borrow/payment), amount, balance_after, order reference
- Acceptance: Can filter by date range
- Acceptance: Shows total outstanding prominently

**US-8: Record Payment (Full or Partial)**
As a restaurant owner, I want to record a payment against a customer's outstanding credit, supporting partial payments.
- Acceptance: Can enter any amount up to the outstanding balance
- Acceptance: Payment method recorded (cash/upi/card)
- Acceptance: Running balance updated immediately
- Acceptance: Receipt/confirmation generated

**US-9: WhatsApp Payment Reminder**
As a restaurant owner, I want to send a WhatsApp message to a customer reminding them of their outstanding balance.
- Acceptance: Pre-formatted message with customer name, amount, and restaurant name
- Acceptance: Sent via WhatsApp Business API (configurable provider)
- Acceptance: Message logged in system (sent_at, message_type)

**US-10: Automated Follow-ups**
As a restaurant owner, I want the system to automatically flag overdue credits and optionally send reminders at configured intervals.
- Acceptance: Configurable reminder schedule (e.g., after 3 days, 7 days, 15 days)
- Acceptance: Dashboard shows overdue credits sorted by age
- Acceptance: One-click send reminder from dashboard

**US-11: Khata Book Dashboard**
As a restaurant owner, I want a dedicated Khata Book page showing all outstanding credits, total amount owed, and customer-wise breakdown.
- Acceptance: Summary cards: total outstanding, number of borrowers, overdue count
- Acceptance: Customer list with outstanding amount, last borrow date, last payment date
- Acceptance: Quick actions: view ledger, record payment, send reminder

## Requirements

### Functional Requirements

#### Add-ons Management (Admin UI)
1. **Modifier Groups CRUD** — Create, read, update, delete modifier groups
2. **Modifier Options CRUD** — Add/edit/delete options within groups with prices
3. **Product Assignment** — Link modifier groups to products (many-to-many via `product_modifiers`)
4. **Bulk Operations** — Assign a group to multiple products at once
5. **Availability Toggle** — Enable/disable individual options without deletion
6. **Edge Function** — `/modifiers` API for all CRUD operations
7. **Menu Management Page** — New section in the existing menu/products management area

#### Khata Book System
1. **Credit Limits** — Per-customer credit limit (stored in `customers` table or new `customer_credit` table)
2. **Khata Ledger** — New `khata_entries` table tracking every borrow and payment
3. **Payment Method** — "Borrow/Udhar" added to PaymentDialog as 5th option
4. **Credit Check** — Block borrow if outstanding + order total > credit limit
5. **Partial Payments** — Record any amount against outstanding balance
6. **WhatsApp Integration** — Send templated messages via WhatsApp Business API
7. **Reminder System** — Configurable follow-up schedule with notification logs
8. **Dashboard Page** — `/khata-book` route with summary, customer list, ledger views
9. **Edge Functions** — `/khata` API for ledger, payments, reminders

### Non-Functional Requirements
- **Performance**: Khata dashboard loads in < 2s for 500+ customers
- **Security**: Only owner/manager can modify credit limits and view full khata
- **Offline**: Borrow orders queued offline, synced when online (existing offline infra)
- **Data Integrity**: Ledger entries are append-only (no edits/deletes, like audit log)
- **WhatsApp Rate Limits**: Respect provider rate limits, queue messages

## Technical Design

### Database Changes

#### Existing tables (no schema change needed for add-ons):
- `modifier_groups` — Already has outlet_id, name, min_select, max_select, is_active
- `modifier_options` — Already has group_id, name, price, sort_order, is_available
- `product_modifiers` — Already has product_id, group_id, sort_order

#### New tables for Khata Book:
```sql
-- Customer credit settings
ALTER TABLE customers ADD COLUMN credit_limit DECIMAL(12,2) DEFAULT 0;
ALTER TABLE customers ADD COLUMN credit_enabled BOOLEAN DEFAULT false;

-- Khata ledger (append-only)
CREATE TABLE khata_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL REFERENCES outlets(id),
  customer_id UUID NOT NULL REFERENCES customers(id),
  order_id UUID REFERENCES orders(id),
  type VARCHAR(20) CHECK (type IN ('borrow', 'payment', 'adjustment', 'waiver')),
  amount DECIMAL(12,2) NOT NULL,
  balance_after DECIMAL(12,2) NOT NULL,
  payment_method VARCHAR(20), -- for payment entries: cash/upi/card
  notes TEXT,
  recorded_by UUID REFERENCES staff(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- WhatsApp notification log
CREATE TABLE whatsapp_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL REFERENCES outlets(id),
  customer_id UUID NOT NULL REFERENCES customers(id),
  phone VARCHAR(20) NOT NULL,
  template_name VARCHAR(50) NOT NULL,
  message_body TEXT,
  status VARCHAR(20) DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'delivered', 'read', 'failed')),
  provider_message_id VARCHAR(100),
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  sent_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ
);

-- Reminder schedule config
CREATE TABLE reminder_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL REFERENCES outlets(id),
  days_after_borrow INTEGER NOT NULL, -- e.g., 3, 7, 15
  template_name VARCHAR(50) NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(outlet_id, days_after_borrow)
);
```

### Edge Functions

#### `/modifiers` (new)
- `GET ?action=list-groups` — List all modifier groups with options
- `GET ?action=list-for-product&product_id=X` — Groups assigned to a product
- `POST action=create-group` — Create modifier group
- `POST action=create-option` — Add option to group
- `POST action=assign-product` — Link group to product(s)
- `PUT action=update-group` / `update-option` — Edit
- `DELETE action=delete-group` / `delete-option` / `unassign-product` — Remove
- `PATCH action=toggle-option` — Toggle availability

#### `/khata` (new)
- `GET ?action=dashboard` — Summary stats (total outstanding, borrower count, overdue)
- `GET ?action=ledger&customer_id=X` — Customer's full ledger
- `GET ?action=overdue&days=7` — Customers with overdue credits
- `POST action=record-payment` — Record partial/full payment
- `POST action=set-credit-limit` — Set customer credit limit (owner/manager)
- `POST action=send-reminder` — Send WhatsApp reminder to customer
- `POST action=waive` — Waive/write-off amount (owner only)

#### `/whatsapp` (new)
- `POST action=send` — Send templated WhatsApp message
- `POST action=webhook` — Receive delivery status callbacks from provider
- `GET ?action=logs&customer_id=X` — Message history

### UI Components

#### Add-ons Management (under Menu/Products section)
- `ModifierGroupsManager.tsx` — List/create/edit groups
- `ModifierOptionsEditor.tsx` — Add/edit options within a group
- `ProductModifierAssigner.tsx` — Assign groups to products (checkbox grid)

#### Khata Book
- `app/(authenticated)/khata-book/page.tsx` — Main dashboard
- `KhataSummaryCards.tsx` — Total outstanding, borrowers, overdue
- `KhataCustomerList.tsx` — Sortable/searchable customer list
- `KhataLedgerDialog.tsx` — Customer ledger modal with transaction history
- `RecordPaymentDialog.tsx` — Payment entry form
- `PaymentDialog.tsx` — Updated with "Borrow" as 5th payment method

### WhatsApp Integration
- Provider abstraction layer supporting Twilio/Gupshup/Meta Cloud API
- Template messages: payment_reminder, overdue_notice, payment_received
- Webhook handler for delivery status updates

## Success Criteria
- Restaurant owner can create modifier groups and assign to products in < 2 minutes
- Add-ons appear correctly in POS ModifierDialog for assigned products
- "Borrow" payment method works end-to-end with credit limit enforcement
- Khata dashboard shows accurate outstanding balances
- WhatsApp reminders sent successfully via Business API
- Partial payments correctly update running balances

## Constraints & Assumptions
- WhatsApp Business API account will be configured by the restaurant (API keys stored in env/settings)
- WhatsApp template messages must be pre-approved by Meta
- Credit limits are per-customer per-outlet
- Khata entries are immutable (append-only ledger)
- Assumes existing modifier DB tables are correctly migrated

## Out of Scope
- Automatic interest/late fees on credit
- Integration with accounting software
- SMS fallback (WhatsApp only for now)
- Customer self-service portal for viewing their credit
- Modifier inventory/stock tracking (e.g., auto-disable when ingredient runs out)
- Bulk import of existing paper khata records

## Dependencies
- Existing `modifier_groups`, `modifier_options`, `product_modifiers` tables
- Existing `customers` table with phone field
- WhatsApp Business API provider account
- Existing POS payment flow (PaymentDialog.tsx)
- Existing Edge Function shared modules (auth, cors, response)
