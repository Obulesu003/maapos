-- ============================================================================
-- Kitchen Shifts Management
-- ============================================================================

-- Create kitchen_shifts table
CREATE TABLE IF NOT EXISTS kitchen_shifts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  outlet_id UUID DEFAULT '11111111-1111-1111-1111-111111111111',
  name VARCHAR(50) NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  days_of_week TEXT[] DEFAULT '{mon,tue,wed,thu,fri,sat,sun}',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE kitchen_shifts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all for kitchen_shifts" ON kitchen_shifts FOR ALL USING (true) WITH CHECK (true);

-- Seed default shifts
INSERT INTO kitchen_shifts (name, start_time, end_time, days_of_week) VALUES
  ('Morning', '06:00', '14:00', '{mon,tue,wed,thu,fri,sat,sun}'),
  ('Afternoon', '14:00', '22:00', '{mon,tue,wed,thu,fri,sat,sun}'),
  ('Night', '22:00', '06:00', '{mon,tue,wed,thu,fri,sat,sun}')
ON CONFLICT DO NOTHING;

-- Get shifts RPC
CREATE OR REPLACE FUNCTION get_kitchen_shifts(
  p_outlet_id UUID DEFAULT '11111111-1111-1111-1111-111111111111'
)
RETURNS JSONB AS $$
BEGIN
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', s.id,
      'name', s.name,
      'startTime', s.start_time::TEXT,
      'endTime', s.end_time::TEXT,
      'daysOfWeek', s.days_of_week,
      'isActive', s.is_active
    ) ORDER BY s.start_time)
    FROM kitchen_shifts s
    WHERE s.outlet_id = p_outlet_id
  ), '[]'::jsonb);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add shift RPC
CREATE OR REPLACE FUNCTION add_kitchen_shift(
  p_outlet_id UUID DEFAULT '11111111-1111-1111-1111-111111111111',
  p_name VARCHAR DEFAULT 'New Shift',
  p_start_time TIME DEFAULT '09:00',
  p_end_time TIME DEFAULT '17:00',
  p_days TEXT[] DEFAULT '{mon,tue,wed,thu,fri,sat,sun}'
)
RETURNS JSONB AS $$
DECLARE
  v_id UUID;
BEGIN
  INSERT INTO kitchen_shifts (outlet_id, name, start_time, end_time, days_of_week)
  VALUES (p_outlet_id, p_name, p_start_time, p_end_time, p_days)
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('success', true, 'id', v_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update shift RPC
CREATE OR REPLACE FUNCTION update_kitchen_shift(
  p_shift_id UUID,
  p_name VARCHAR DEFAULT NULL,
  p_start_time TIME DEFAULT NULL,
  p_end_time TIME DEFAULT NULL,
  p_days TEXT[] DEFAULT NULL,
  p_is_active BOOLEAN DEFAULT NULL
)
RETURNS JSONB AS $$
BEGIN
  UPDATE kitchen_shifts
  SET
    name = COALESCE(p_name, name),
    start_time = COALESCE(p_start_time, start_time),
    end_time = COALESCE(p_end_time, end_time),
    days_of_week = COALESCE(p_days, days_of_week),
    is_active = COALESCE(p_is_active, is_active),
    updated_at = now()
  WHERE id = p_shift_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Shift not found');
  END IF;

  RETURN jsonb_build_object('success', true, 'id', p_shift_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Delete shift RPC
CREATE OR REPLACE FUNCTION delete_kitchen_shift(p_shift_id UUID)
RETURNS JSONB AS $$
BEGIN
  DELETE FROM kitchen_shifts WHERE id = p_shift_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Shift not found');
  END IF;
  RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
