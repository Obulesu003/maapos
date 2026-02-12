-- Create outlet_settings table for syncing receipt branding
CREATE TABLE IF NOT EXISTS public.outlet_settings (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    outlet_id UUID NOT NULL,
    business_name TEXT,
    address TEXT,
    gst_number TEXT,
    cin TEXT,
    tagline TEXT,
    logo_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(outlet_id)
);

-- Enable RLS
ALTER TABLE public.outlet_settings ENABLE ROW LEVEL SECURITY;

-- Policy: Allow authenticated staff to view settings
CREATE POLICY "Staff can view outlet settings" 
ON public.outlet_settings FOR SELECT 
TO authenticated 
USING (true);

-- Policy: Allow authenticated staff to update settings
CREATE POLICY "Staff can update outlet settings" 
ON public.outlet_settings FOR UPDATE 
TO authenticated 
USING (true)
WITH CHECK (true);

-- Policy: Allow authenticated staff to insert settings
CREATE POLICY "Staff can insert outlet settings" 
ON public.outlet_settings FOR INSERT 
TO authenticated 
WITH CHECK (true);

-- Add to publication for Realtime Sync
ALTER PUBLICATION supabase_realtime ADD TABLE public.outlet_settings;
