# Guest Ordering System (QR Menu & KDS)

## Overview
Implement a "Guest Ordering" system where customers can scan a QR code (link), browse the menu, and place orders without logging in. The system will capture guest details (Name, Phone, Address) during checkout. If the guest is returning (identified by phone), their address will auto-fill. Orders will be sent to the Kitchen Display System (KDS), where staff can partially accept items and send order confirmations via WhatsApp (Click-to-Send).

## Success Criteria
- [ ] Customers can view menu via `/guest/menu/[tableId]` without login.
- [ ] New customers are saved to DB; Returning customers get auto-filled address.
- [ ] KDS displays Guest Orders with a distinct UI.
- [ ] Staff can "Reject" specific items within an order (Partial Acceptance).
- [ ] "Send to WhatsApp" button appears on KDS, opening `wa.me` with order details.
- [ ] Order status updates ("Cooking", "Ready", "Served") reflect in the system.

## Tech Stack
- **Frontend**: Next.js (New `/guest` route group).
- **State Management**: React Context + LocalStorage (for Cart).
- **Database**: Supabase (New `guest_profiles` table).
- **Icons**: Lucide React.
- **Messaging**: WhatsApp URL Scheme (`wa.me`).

## File Structure
```
app/
├── guest/
│   ├── menu/
│   │   └── [tableId]/
│   │       └── page.tsx      # Public Menu Grid
│   ├── cart/
│   │   └── page.tsx          # Checkout Form
│   └── layout.tsx            # Guest Layout (No Sidebar)
lib/
├── api.ts                    # Updated with user lookup & guest order APIs
```

## Task Breakdown

### Phase 1: Database & API Layer (Backend)
- **Task 1: Schema Design**
    - **Agent**: `database-architect`
    - **Input**: `migrations/guest_schema.sql`
    - **Actions**:
        - Create `guest_profiles` table (phone [PK], name, address, last_visit).
        - Update `orders` table to link `guest_id` (optional FK).
    - **Output**: Applied Migration.
    - **Verify**: `guest_profiles` exists in Supabase.

- **Task 2: API Implementation**
    - **Agent**: `backend-specialist`
    - **Input**: `app/lib/api.ts`
    - **Actions**:
        - `getGuestByPhone(phone)`: Returns name/address.
        - `createGuestOrder(orderData, guestDetails)`: Transaction to save guest + create order.
    - **Output**: Updated `api.ts`.
    - **Verify**: Call `getGuestByPhone` with mock data returns result.

### Phase 2: Guest Frontend (Web)
- **Task 3: Guest Menu Layout**
    - **Agent**: `frontend-specialist`
    - **Input**: `app/guest/menu/[tableId]/page.tsx`
    - **Actions**:
        - Adapt `MenuGrid` for public view (remove edit controls).
        - Implement "Add to Cart" using LocalStorage.
    - **Output**: Responsive Public Menu Page.
    - **Verify**: Page loads on `/guest/menu/1`.

- **Task 4: Checkout & Auto-fill Logic**
    - **Agent**: `frontend-specialist`
    - **Input**: `app/guest/cart/page.tsx`
    - **Actions**:
        - Create Form: Name, Phone, Address.
        - On Phone Blur: Call `getGuestByPhone`. If found -> Fill Address.
        - Submit: Call `createGuestOrder`.
    - **Output**: Functional Checkout Page.
    - **Verify**: Entering existing phone number auto-fills name/address.

### Phase 3: Kitchen Display System (KDS) Updates
- **Task 5: KDS Partial Acceptance UI**
    - **Agent**: `frontend-specialist`
    - **Input**: `app/kds/page.tsx`
    - **Actions**:
        - Add checkboxes/toggle per item in Incoming Orders.
        - "Accept Selected": Updates status to 'preparing', marks rejected items as 'cancelled'.
    - **Output**: Enhanced KDS Card Component.
    - **Verify**: Selecting 2/3 items and clicking Accept updates only those 2.

- **Task 6: WhatsApp Integration**
    - **Agent**: `frontend-specialist`
    - **Input**: `app/kds/page.tsx`
    - **Actions**:
        - Add "WhatsApp" button on Order Card.
        - Logic: Generate `https://wa.me/<phone>?text=Order #123 Confirmed...`
    - **Output**: Working WhatsApp Button.
    - **Verify**: Clicking button opens WhatsApp Web with correct message.

## Phase X: Verification Checklist
- [ ] **Data Integrity**: Guest profile saved correctly on first order.
- [ ] **Auto-fill**: Returning guest auto-fill works 100%.
- [ ] **Order Flow**: Guest Order -> KDS -> Partial Accept -> WhatsApp -> Done.
- [ ] **Security**: Guest cannot access Admin/Staff routes.
- [ ] **Mobile Responsive**: Public menu looks perfect on Phone (Portrait).
