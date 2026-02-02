-- ============================================
-- MAA POS - Table Reservations Schema
-- Run after base schema
-- ============================================

-- Reservations Table
CREATE TABLE IF NOT EXISTS reservations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_id UUID REFERENCES outlets(id) NOT NULL,
    
    -- Customer Info
    customer_name VARCHAR(100) NOT NULL,
    customer_phone VARCHAR(20) NOT NULL,
    customer_email VARCHAR(100),
    party_size INT NOT NULL CHECK (party_size > 0),
    
    -- Reservation Time
    reservation_date DATE NOT NULL,
    reservation_time TIME NOT NULL,
    duration_minutes INT DEFAULT 90, -- Expected dining duration
    
    -- Table Assignment
    table_id UUID REFERENCES tables(id),
    section VARCHAR(50), -- Preferred section: indoor, outdoor, private
    special_requests TEXT,
    
    -- Status
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN (
        'pending',      -- Awaiting confirmation
        'confirmed',    -- Confirmed by restaurant
        'seated',       -- Guest has arrived and seated
        'completed',    -- Dining finished
        'cancelled',    -- Cancelled by guest
        'no_show'       -- Guest didn't arrive
    )),
    
    -- Source
    source VARCHAR(20) DEFAULT 'walk_in' CHECK (source IN (
        'walk_in',      -- Direct booking
        'phone',        -- Phone call
        'website',      -- Online booking
        'whatsapp',     -- WhatsApp message
        'aggregator'    -- Via Zomato/Swiggy
    )),
    
    -- Tracking
    confirmed_by UUID REFERENCES staff(id),
    reminder_sent BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Waitlist Table (for walk-ins when tables are full)
CREATE TABLE IF NOT EXISTS waitlist (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_id UUID REFERENCES outlets(id) NOT NULL,
    
    customer_name VARCHAR(100) NOT NULL,
    customer_phone VARCHAR(20) NOT NULL,
    party_size INT NOT NULL,
    
    -- Queue Position
    position INT NOT NULL,
    estimated_wait_minutes INT,
    
    -- Status
    status VARCHAR(20) DEFAULT 'waiting' CHECK (status IN (
        'waiting',      -- In queue
        'notified',     -- SMS sent, table ready
        'seated',       -- Guest seated
        'cancelled',    -- Left or cancelled
        'expired'       -- Didn't respond to notification
    )),
    
    notified_at TIMESTAMP,
    seated_at TIMESTAMP,
    table_id UUID REFERENCES tables(id),
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for Reservations
CREATE INDEX IF NOT EXISTS idx_reservations_outlet_date ON reservations(outlet_id, reservation_date);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations(status);
CREATE INDEX IF NOT EXISTS idx_reservations_phone ON reservations(customer_phone);
CREATE INDEX IF NOT EXISTS idx_waitlist_outlet_status ON waitlist(outlet_id, status);

-- Trigger for updated_at
CREATE TRIGGER update_reservations_timestamp BEFORE UPDATE ON reservations
FOR EACH ROW EXECUTE FUNCTION update_updated_at();
