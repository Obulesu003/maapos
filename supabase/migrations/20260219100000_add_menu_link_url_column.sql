-- ============================================================
-- Migration: Add menu_link_url as top-level column + ensure settings JSONB exists
-- Created: 2026-02-19
-- Description:
--   1. Ensure outlets has a settings JSONB column (for tax, email, etc.)
--   2. Add menu_link_url as a top-level column on outlets
--      Previously stored inside settings JSONB which was unreliable.
--   3. Migrate any existing data from settings->menu_link_url to the new column
-- ============================================================

-- 1. Ensure settings JSONB column exists
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS settings JSONB DEFAULT '{}';

-- 2. Add menu_link_url as a top-level column
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS menu_link_url TEXT DEFAULT '';

-- 3. Migrate existing data from settings JSONB to the new column
UPDATE outlets
SET menu_link_url = settings->>'menu_link_url'
WHERE settings->>'menu_link_url' IS NOT NULL
  AND settings->>'menu_link_url' != ''
  AND (menu_link_url IS NULL OR menu_link_url = '');
