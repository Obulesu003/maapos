-- ============================================================================
-- KDS Station Routing Fix
-- Links categories to kitchen stations so items appear in correct station tabs
-- ============================================================================

-- Step 1: Add kitchen_station_id to categories
ALTER TABLE categories ADD COLUMN IF NOT EXISTS kitchen_station_id UUID REFERENCES kitchen_stations(id);

-- Step 2: Auto-assign stations to categories where names match
-- This maps categories to stations if they share a similar name
-- You can also manually assign via:
--   UPDATE categories SET kitchen_station_id = '<station_uuid>' WHERE id = '<category_uuid>';

-- For now, default ALL categories to the first station (Grill) so items show up somewhere
-- The user can reassign them later from the dashboard
UPDATE categories c
SET kitchen_station_id = (SELECT id FROM kitchen_stations ORDER BY display_order LIMIT 1)
WHERE c.kitchen_station_id IS NULL;
