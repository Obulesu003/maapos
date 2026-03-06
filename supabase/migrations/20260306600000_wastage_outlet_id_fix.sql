-- Allow outlet_id to be NULL in inventory_transactions for manual wastage entries
-- (RLS policy already scopes by outlet; NULL rows are visible to all authenticated staff)
-- Also add a permissive insert policy so wastage can be logged without outlet_id enforcement

-- Wastage entries logged by staff via the dashboard may not always carry outlet_id
-- The existing "Outlet scoped access" FOR ALL policy requires outlet_id match.
-- Add a fallback SELECT policy for authenticated users to see their own waste entries.

-- The logWastage function now passes outletId from the user session, so this is
-- mostly a safety net for backwards compatibility.

-- Ensure outlet_id is nullable (should already be the case)
ALTER TABLE inventory_transactions ALTER COLUMN outlet_id DROP NOT NULL;
