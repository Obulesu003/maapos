-- RPC to update kitchen station properties
DROP FUNCTION IF EXISTS public.update_kitchen_station(UUID, VARCHAR, VARCHAR, INT, BOOLEAN);

CREATE OR REPLACE FUNCTION update_kitchen_station(
  p_station_id UUID,
  p_name VARCHAR DEFAULT NULL,
  p_emoji VARCHAR DEFAULT NULL,
  p_target_tat INT DEFAULT NULL,
  p_is_active BOOLEAN DEFAULT NULL
)
RETURNS JSONB AS $$
BEGIN
  UPDATE kitchen_stations
  SET
    name = COALESCE(p_name, name),
    emoji = COALESCE(p_emoji, emoji),
    target_tat_minutes = COALESCE(p_target_tat, target_tat_minutes),
    is_active = COALESCE(p_is_active, is_active),
    updated_at = now()
  WHERE id = p_station_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Station not found');
  END IF;

  RETURN jsonb_build_object('success', true, 'id', p_station_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Login sessions table
CREATE TABLE IF NOT EXISTS kds_login_sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  station_id UUID REFERENCES kitchen_stations(id) ON DELETE SET NULL,
  station_name VARCHAR(100),
  role VARCHAR(20),
  login_at TIMESTAMPTZ DEFAULT now(),
  logout_at TIMESTAMPTZ,
  ip_address TEXT,
  user_agent TEXT,
  is_active BOOLEAN DEFAULT true
);

-- Enable RLS
ALTER TABLE kds_login_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all for kds_login_sessions" ON kds_login_sessions FOR ALL USING (true) WITH CHECK (true);

-- RPC to get login sessions
CREATE OR REPLACE FUNCTION get_kds_login_sessions(p_limit INT DEFAULT 50)
RETURNS JSONB AS $$
BEGIN
  RETURN COALESCE((
    SELECT jsonb_agg(row_to_json(s))
    FROM (
      SELECT id, station_id, station_name, role, login_at, logout_at, ip_address, is_active,
             EXTRACT(EPOCH FROM (COALESCE(logout_at, now()) - login_at)) as duration_seconds
      FROM kds_login_sessions
      ORDER BY login_at DESC
      LIMIT p_limit
    ) s
  ), '[]'::jsonb);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
