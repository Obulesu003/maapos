# KDS Setup Guide - Complete Workflow

## 🎯 Overview

This guide walks you through setting up the Kitchen Display System from database to TV screens.

---

## ✅ Prerequisites (Already Done)

- ✅ Database schema applied to Supabase
- ✅ 5 kitchen stations seeded (Grill, Fryer, Salad, Drinks, Expo)
- ✅ Socket.IO server running
- ✅ KDS REST API operational
- ✅ Station Admin UI built

---

## 📋 Step-by-Step Setup

### **Step 1: Assign Products to Stations** (5 minutes)

1. **Open Station Admin:**
   ```
   URL: http://localhost:3000/admin/stations
   Login: Admin credentials
   ```

2. **For Each Station, Click "📦 Products" Button:**

   **Grill Station (🔥):**
   - ☑ Chicken Burger
   - ☑ Grilled Chicken
   - ☑ Paneer Tikka
   - ☑ Steak
   - ☑ Kebabs

   **Fryer Station (🍟):**
   - ☑ French Fries
   - ☑ Onion Rings
   - ☑ Chicken Wings
   - ☑ Spring Rolls

   **Salad Station (🥗):**
   - ☑ Caesar Salad
   - ☑ Greek Salad
   - ☑ Fruit Bowl
   - ☑ Coleslaw

   **Drinks Station (🍹):**
   - ☑ Mojito
   - ☑ Lemonade
   - ☑ Smoothies
   - ☑ Milkshakes
   - ☑ Coffee/Tea

   **Expo (✅):**
   - Usually doesn't need specific products
   - Views all stations' output

3. **Click "Assign N Products"** for each station

4. **Verify:**
   ```sql
   -- Run in Supabase SQL Editor
   SELECT
     ks.name as station,
     COUNT(*) as product_count
   FROM product_stations ps
   JOIN kitchen_stations ks ON ps.station_id = ks.id
   GROUP BY ks.name;
   ```

---

### **Step 2: Configure KDS TV Screens** (10 minutes per TV)

#### **Hardware Options:**

**Option A: Raspberry Pi / Fire TV Stick**
```
Hardware: Raspberry Pi 4 / Fire TV Stick
Browser: Chromium / Silk Browser
Mode: Kiosk mode
Cost: $30-50
```

**Option B: Android Tablet**
```
Hardware: 10"+ Android tablet with stand
Browser: Chrome
Mode: Full screen
Cost: $100-200
```

**Option C: Smart TV with Browser**
```
Hardware: Any Smart TV with browser
Browser: Built-in browser
Mode: Full screen
Cost: Existing TV
```

#### **Network Setup:**

1. **Connect to WiFi:**
   - Same network as backend server
   - Strong signal (near router or use extender)

2. **Note Backend IP:**
   ```bash
   # On backend server
   ipconfig  # Windows
   ifconfig  # Linux/Mac
   ```
   Example: `192.168.1.100`

#### **Browser Configuration:**

**Per Station TV Setup:**

1. **Grill Station TV:**
   ```
   URL: http://192.168.1.100:3000/kds?station=Grill
   ```

2. **Fryer Station TV:**
   ```
   URL: http://192.168.1.100:3000/kds?station=Fryer
   ```

3. **Salad Station TV:**
   ```
   URL: http://192.168.1.100:3000/kds?station=Salad
   ```

4. **Drinks Station TV:**
   ```
   URL: http://192.168.1.100:3000/kds?station=Drinks
   ```

5. **Expo TV (All Stations):**
   ```
   URL: http://192.168.1.100:3000/kds
   ```

#### **Login on Each TV:**

1. Open URL
2. Login with kitchen staff credentials
3. JWT token saved in localStorage
4. Socket.IO auto-connects

#### **Enable Full Screen:**

- **Desktop Browser:** Press `F11`
- **Tablet/Mobile:** Add to Home Screen, opens full screen
- **Fire TV:** Silk browser → Menu → Settings → Full Screen

#### **Prevent Sleep/Screensaver:**

**Raspberry Pi:**
```bash
sudo nano /etc/xdg/lxsession/LXDE-pi/autostart
# Add:
@xset s off
@xset -dpms
@xset s noblank
```

**Android Tablet:**
- Settings → Display → Sleep → Never
- Or use app: "Stay Alive!" or "Caffeine"

**Fire TV:**
- Settings → Display & Sounds → Screen Saver → Never

---

### **Step 3: Update POS Order Creation** (Backend)

**File:** `backend/src/routes/orders.ts`

When creating order items, auto-assign `station_id`:

```typescript
// After creating order, for each item:
for (const item of orderItems) {
  // Query product_stations to get station assignment
  const [assignment] = await db
    .select({ stationId: productStations.stationId })
    .from(productStations)
    .where(eq(productStations.productId, item.productId))
    .limit(1);

  // Set station_id if product is assigned
  if (assignment) {
    item.stationId = assignment.stationId;
  }
}

// Then insert order items with station_id
await db.insert(orderItems).values(itemsWithStations);

// Emit Socket.IO event
emitKdsEvent(outletId, null, KDS_EVENTS.NEW_ORDER, {
  orderId: order.id,
  items: itemsWithStations,
});
```

---

### **Step 4: Test End-to-End** (5 minutes)

1. **Create Test Order in POS:**
   ```
   Table 1:
   - 2x Chicken Burger (Grill)
   - 1x French Fries (Fryer)
   - 1x Mojito (Drinks)
   ```

2. **Verify on TVs:**

   **Grill TV should show:**
   ```
   [Table 1] Order #1234  📍 Just now
   ⏱️ PENDING
   • 2x Chicken Burger
     [START PREP] button
   ```

   **Fryer TV should show:**
   ```
   [Table 1] Order #1234  📍 Just now
   ⏱️ PENDING
   • 1x French Fries
     [START PREP] button
   ```

   **Drinks TV should show:**
   ```
   [Table 1] Order #1234  📍 Just now
   ⏱️ PENDING
   • 1x Mojito
     [START PREP] button
   ```

   **Expo TV should show:**
   ```
   All items from all stations
   ```

3. **Test Workflow:**
   - Click **[START PREP]** on Grill → Status changes to "IN PROGRESS"
   - Timer starts counting
   - Click **[READY]** → Item moves to ready section
   - Expo clicks **[BUMP ALL]** → Order disappears

4. **Check Database:**
   ```sql
   SELECT
     oi.product_name,
     oi.kds_status,
     oi.started_at,
     oi.bumped_at,
     ks.name as station
   FROM order_items oi
   LEFT JOIN kitchen_stations ks ON oi.station_id = ks.id
   WHERE oi.order_id = 'ORDER_ID_HERE';
   ```

---

## 🎨 TV Positioning Guide

```
Kitchen Layout:

         [Expo TV - Central]
                ↓
    ┌─────────┴─────────┐
    │                   │
[Grill TV]         [Fryer TV]
    │                   │
    └─────────┬─────────┘
              ↓
     [Salad TV]  [Drinks TV]
```

**Positioning Tips:**
- Chef's eye level (5-6 feet high)
- Visible from work area
- Not in direct sunlight
- Away from heat/grease if possible
- Touchscreen accessible (if using tablets)

---

## 🔧 Troubleshooting

### **TV not showing orders:**

1. **Check Socket.IO connection:**
   - Open browser console (F12)
   - Look for "Socket connected" message
   - If not: Check network, backend running

2. **Verify station name:**
   - URL param must match database exactly
   - Case-sensitive: `?station=Grill` not `?station=grill`

3. **Check JWT token:**
   - Open Developer Tools → Application → Local Storage
   - Look for `maa_token` key
   - If missing: Login again

### **Orders not updating in real-time:**

1. **Backend Socket.IO port blocked:**
   ```bash
   # Test from TV browser
   telnet BACKEND_IP 7071
   ```

2. **Check browser console for errors**

3. **Verify emitKdsEvent is called:**
   ```typescript
   // In backend order creation
   console.log('Emitting KDS event:', eventData);
   emitKdsEvent(...);
   ```

### **Wrong items on wrong station:**

1. **Check product_stations mapping:**
   ```sql
   SELECT p.name, ks.name as station
   FROM product_stations ps
   JOIN products p ON ps.product_id = p.id
   JOIN kitchen_stations ks ON ps.station_id = ks.id
   WHERE p.name = 'Chicken Burger';
   ```

2. **Re-assign product in Admin UI**

---

## 📊 Monitoring

### **Check Active Connections:**

Backend logs will show:
```
[Socket.IO] Connected: socket_id | user=staff123 outlet=outlet123 station=Grill
```

### **Check Order Flow:**

```bash
# In backend logs, look for:
[kds/orders] GET /api/kds/orders?station=Grill
[Socket.IO] Emitting kds:new_order to outlet:123:station:Grill
[Socket.IO] Emitting kds:item_update to outlet:123:station:Grill
```

---

## ✅ Setup Complete Checklist

- [ ] Products assigned to all stations via Admin UI
- [ ] 5 TV screens configured and logged in
- [ ] Each TV showing correct station URL
- [ ] POS order creation emits Socket.IO events
- [ ] Test order created and visible on TVs
- [ ] Prep workflow tested (Start → Ready → Bump)
- [ ] All TVs in full screen mode
- [ ] Sleep/screensaver disabled
- [ ] Network stable, no dropouts

---

## 🚀 You're Live!

Your Kitchen Display System is now fully operational. Kitchen staff can:
- See orders in real-time as they're created
- Track preparation status
- Manage workflow efficiently
- Bump completed orders

**Questions?** Check the health check doc:
`.claude/epics/kds/KDS_HEALTH_CHECK.md`
