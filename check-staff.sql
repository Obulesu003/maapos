-- Check if admin staff exists in Supabase
SELECT id, name, phone, role, is_active, outlet_id
FROM staff
WHERE phone = '9606309213';

-- Check all staff
SELECT id, name, phone, role, is_active
FROM staff
ORDER BY created_at DESC
LIMIT 10;
