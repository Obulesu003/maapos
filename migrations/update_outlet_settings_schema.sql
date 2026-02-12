-- Add missing columns if they don't exist
ALTER TABLE public.outlet_settings ADD COLUMN IF NOT EXISTS business_name TEXT;
ALTER TABLE public.outlet_settings ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE public.outlet_settings ADD COLUMN IF NOT EXISTS gst_number TEXT;
ALTER TABLE public.outlet_settings ADD COLUMN IF NOT EXISTS cin TEXT;
ALTER TABLE public.outlet_settings ADD COLUMN IF NOT EXISTS tagline TEXT;
ALTER TABLE public.outlet_settings ADD COLUMN IF NOT EXISTS logo_url TEXT;

-- New columns for Enterprise Receipt
ALTER TABLE public.outlet_settings ADD COLUMN IF NOT EXISTS fssai_number TEXT;
ALTER TABLE public.outlet_settings ADD COLUMN IF NOT EXISTS show_fssai BOOLEAN DEFAULT true;
ALTER TABLE public.outlet_settings ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.outlet_settings ADD COLUMN IF NOT EXISTS show_social_links BOOLEAN DEFAULT true;
ALTER TABLE public.outlet_settings ADD COLUMN IF NOT EXISTS opening_hours TEXT;
ALTER TABLE public.outlet_settings ADD COLUMN IF NOT EXISTS phone_number TEXT;
ALTER TABLE public.outlet_settings ADD COLUMN IF NOT EXISTS menu_url TEXT;
ALTER TABLE public.outlet_settings ADD COLUMN IF NOT EXISTS order_number_prefix TEXT DEFAULT 'UFC-';
ALTER TABLE public.outlet_settings ADD COLUMN IF NOT EXISTS order_number_store_id TEXT DEFAULT '0108';

-- Enable RLS (idempotent)
ALTER TABLE public.outlet_settings ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to ensure clean state
DROP POLICY IF EXISTS "Staff can view outlet settings" ON public.outlet_settings;
DROP POLICY IF EXISTS "Staff can update outlet settings" ON public.outlet_settings;
DROP POLICY IF EXISTS "Staff can insert outlet settings" ON public.outlet_settings;
DROP POLICY IF EXISTS "Public can view outlet settings" ON public.outlet_settings;
DROP POLICY IF EXISTS "Public can update outlet settings" ON public.outlet_settings;
DROP POLICY IF EXISTS "Public can insert outlet settings" ON public.outlet_settings;

-- Recreate Policies
CREATE POLICY "Public can view outlet settings" 
ON public.outlet_settings FOR SELECT 
TO public 
USING (true);

CREATE POLICY "Public can update outlet settings" 
ON public.outlet_settings FOR UPDATE 
TO public 
USING (true)
WITH CHECK (true);

CREATE POLICY "Public can insert outlet settings" 
ON public.outlet_settings FOR INSERT 
TO public 
WITH CHECK (true);

-- Ensure Publication exists (idempotent-ish, usually safe to re-run or ignore error if exists, but we can check)
-- Actually, ALTER PUBLICATION IF NOT EXISTS is just a syntax error.
-- We can just execute it and disregard if 'already added'.
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.outlet_settings;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END
$$;
