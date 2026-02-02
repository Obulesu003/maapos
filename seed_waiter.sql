-- Create a Waiter account for POS-only access
INSERT INTO staff (outlet_id, name, phone, pin, role)
VALUES ('11111111-1111-1111-1111-111111111111', 'POS Staff', '9999999999', '0000', 'waiter')
ON CONFLICT (phone) DO UPDATE 
SET pin = '0000', role = 'waiter'; -- Ensure specific credentials for verification
