-- Create surge_config table for storing surge pricing settings
CREATE TABLE IF NOT EXISTS surge_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  is_enabled BOOLEAN DEFAULT true,
  surge_percentage INTEGER DEFAULT 20,
  start_hour INTEGER DEFAULT 0,
  end_hour INTEGER DEFAULT 6,
  excluded_categories TEXT[] DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert default config if not exists
INSERT INTO surge_config (is_enabled, surge_percentage, start_hour, end_hour, excluded_categories)
SELECT true, 20, 0, 6, '{}'
WHERE NOT EXISTS (SELECT 1 FROM surge_config);
