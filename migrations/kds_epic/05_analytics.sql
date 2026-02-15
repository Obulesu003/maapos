-- Migration: Enhanced Analytics (Issue #45)
-- Description: Add comprehensive KDS analytics with efficiency tracking and hourly breakdown

-- RPC: Get KDS Analytics
CREATE OR REPLACE FUNCTION get_kds_analytics(
  p_outlet_id UUID,
  p_start_date TIMESTAMPTZ DEFAULT NULL,
  p_end_date TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
  v_total_items INTEGER;
  v_completed_orders INTEGER;
  v_on_time_orders INTEGER;
  v_total_orders INTEGER;
  v_avg_prep_seconds NUMERIC;
  v_efficiency_percent NUMERIC;
  v_hourly_data JSONB;
  v_station_breakdown JSONB;
  v_start TIMESTAMPTZ;
  v_end TIMESTAMPTZ;
BEGIN
  -- Default to today if dates not provided
  v_start := COALESCE(p_start_date, CURRENT_DATE);
  v_end := COALESCE(p_end_date, CURRENT_DATE + INTERVAL '1 day');

  -- Total items prepared
  SELECT COUNT(*)
  INTO v_total_items
  FROM order_items oi
  JOIN orders o ON oi.order_id = o.id
  WHERE o.outlet_id = p_outlet_id
    AND oi.kds_status = 'ready'
    AND oi.completed_at BETWEEN v_start AND v_end;

  -- Completed orders count
  SELECT COUNT(*)
  INTO v_completed_orders
  FROM orders
  WHERE outlet_id = p_outlet_id
    AND status = 'completed'
    AND completed_at BETWEEN v_start AND v_end;

  -- Total orders for efficiency calculation
  SELECT COUNT(*)
  INTO v_total_orders
  FROM orders
  WHERE outlet_id = p_outlet_id
    AND status IN ('completed', 'active', 'preparing')
    AND created_at BETWEEN v_start AND v_end;

  -- On-time orders (completed within TAT target)
  SELECT COUNT(*)
  INTO v_on_time_orders
  FROM orders o
  WHERE o.outlet_id = p_outlet_id
    AND o.status = 'completed'
    AND o.completed_at BETWEEN v_start AND v_end
    AND EXTRACT(EPOCH FROM (o.completed_at - o.created_at)) / 60 <= (
      SELECT COALESCE(MIN(ks.target_tat_minutes), 15)
      FROM order_items oi
      JOIN kitchen_stations ks ON oi.kitchen_station = ks.name
      WHERE oi.order_id = o.id
    );

  -- Average prep time in seconds
  SELECT COALESCE(AVG(EXTRACT(EPOCH FROM (oi.completed_at - oi.created_at))), 0)
  INTO v_avg_prep_seconds
  FROM order_items oi
  JOIN orders o ON oi.order_id = o.id
  WHERE o.outlet_id = p_outlet_id
    AND oi.kds_status = 'ready'
    AND oi.completed_at BETWEEN v_start AND v_end;

  -- Calculate efficiency percentage
  IF v_total_orders > 0 THEN
    v_efficiency_percent := ROUND((v_on_time_orders::NUMERIC / v_total_orders::NUMERIC) * 100, 1);
  ELSE
    v_efficiency_percent := 0;
  END IF;

  -- Hourly data breakdown
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'hour', hour_value,
      'orders', order_count,
      'items', item_count,
      'avgPrepSeconds', ROUND(avg_prep, 0)
    )
    ORDER BY hour_value
  ), '[]'::jsonb)
  INTO v_hourly_data
  FROM (
    SELECT
      EXTRACT(HOUR FROM o.created_at)::INTEGER AS hour_value,
      COUNT(DISTINCT o.id) AS order_count,
      COUNT(oi.id) AS item_count,
      COALESCE(AVG(EXTRACT(EPOCH FROM (oi.completed_at - oi.created_at))), 0) AS avg_prep
    FROM orders o
    LEFT JOIN order_items oi ON o.id = oi.order_id AND oi.kds_status = 'ready'
    WHERE o.outlet_id = p_outlet_id
      AND o.created_at BETWEEN v_start AND v_end
    GROUP BY hour_value
  ) hourly;

  -- Station breakdown
  SELECT COALESCE(jsonb_object_agg(
    station_name,
    jsonb_build_object(
      'total', total_items,
      'completed', completed_items,
      'avgSeconds', ROUND(avg_seconds, 0)
    )
  ), '{}'::jsonb)
  INTO v_station_breakdown
  FROM (
    SELECT
      COALESCE(ks.name, 'Unknown') AS station_name,
      COUNT(oi.id) AS total_items,
      COUNT(oi.id) FILTER (WHERE oi.kds_status = 'ready') AS completed_items,
      COALESCE(AVG(EXTRACT(EPOCH FROM (oi.completed_at - oi.created_at))) FILTER (WHERE oi.kds_status = 'ready'), 0) AS avg_seconds
    FROM order_items oi
    JOIN orders o ON oi.order_id = o.id
    LEFT JOIN kitchen_stations ks ON oi.kitchen_station = ks.name
    WHERE o.outlet_id = p_outlet_id
      AND o.created_at BETWEEN v_start AND v_end
    GROUP BY station_name
  ) stations;

  -- Build final result
  v_result := jsonb_build_object(
    'totalItems', v_total_items,
    'completedOrders', v_completed_orders,
    'onTimeOrders', v_on_time_orders,
    'avgPrepSeconds', ROUND(v_avg_prep_seconds, 0),
    'efficiencyPercent', v_efficiency_percent,
    'hourlyData', v_hourly_data,
    'stationBreakdown', v_station_breakdown
  );

  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- Success message
DO $$
BEGIN
  RAISE NOTICE 'Enhanced analytics migration completed successfully';
END $$;

/*
-- ROLLBACK (uncomment to rollback)
-- DROP FUNCTION IF EXISTS get_kds_analytics(UUID, TIMESTAMPTZ, TIMESTAMPTZ);
*/
