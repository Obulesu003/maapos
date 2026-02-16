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
