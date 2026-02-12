-- Check outlets
SELECT 'OUTLETS:' as info;
SELECT id, name FROM outlets;

-- Check staff
SELECT '\nSTAFF:' as info;
SELECT id, name, phone, outlet_id, role, is_active FROM staff;

-- Check specific users
SELECT '\nADMIN USER (ufc2026):' as info;
SELECT * FROM staff WHERE phone = 'ufc2026';

SELECT '\nSTAFF USER (staff):' as info;
SELECT * FROM staff WHERE phone = 'staff';
