-- Update Staff (Waiter) Credentials
INSERT INTO staff (outlet_id, name, phone, pin, role)
VALUES ('11111111-1111-1111-1111-111111111111', 'Anil', 'anil', '112233', 'waiter')
ON CONFLICT (phone) DO UPDATE 
SET pin = '112233', role = 'waiter', name = 'Anil';

-- Update Admin Credentials
INSERT INTO staff (outlet_id, name, phone, pin, role)
VALUES ('11111111-1111-1111-1111-111111111111', 'Admin User', 'ufc2026', '9519511108', 'admin')
ON CONFLICT (phone) DO UPDATE 
SET pin = '9519511108', role = 'admin';
