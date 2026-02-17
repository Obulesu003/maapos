-- ============================================================================
-- Auto-Complete Orders Migration
-- Task #70: Auto-complete trigger when all items are terminal
-- Task #76: Backfill existing orders
-- Task #71: Station-filtered recall
-- ============================================================================

-- ── Task #70: Auto-complete trigger ──────────────────────────────────────

CREATE OR REPLACE FUNCTION fn_auto_complete_order()
RETURNS TRIGGER AS $$
BEGIN
  -- Only proceed if status actually changed
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  -- Check if all items for this order are in terminal status
  IF NOT EXISTS (
    SELECT 1 FROM order_items oi
    WHERE oi.order_id = NEW.order_id
      AND oi.status NOT IN ('ready', 'served', 'bumped')
  ) THEN
    -- All items are terminal, check if order needs completion
    UPDATE orders
    SET status = 'completed', updated_at = now()
    WHERE id = NEW.order_id
      AND status NOT IN ('completed', 'served', 'archived', 'cancelled');
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_auto_complete_order
  AFTER UPDATE OF status ON order_items
  FOR EACH ROW
  WHEN (NEW.status IS DISTINCT FROM OLD.status)
  EXECUTE FUNCTION fn_auto_complete_order();


-- ── Task #76: Backfill existing orders ───────────────────────────────────

-- Backfill: set orders to 'completed' where all items are in terminal status
UPDATE orders o
SET status = 'completed', updated_at = now()
WHERE o.status NOT IN ('completed', 'served', 'archived', 'cancelled')
  AND NOT EXISTS (
    SELECT 1 FROM order_items oi
    WHERE oi.order_id = o.id
      AND oi.status NOT IN ('ready', 'served', 'bumped')
  )
  AND EXISTS (
    SELECT 1 FROM order_items oi WHERE oi.order_id = o.id
  );


-- ── Task #71: Station-filtered recall ────────────────────────────────────

DROP FUNCTION IF EXISTS public.get_kds_history_v2(INT, UUID);
DROP FUNCTION IF EXISTS public.get_kds_history_v2(INT, UUID, TEXT);
DROP FUNCTION IF EXISTS public.get_kds_history_v2(INT);
DROP FUNCTION IF EXISTS public.get_kds_history_v2();

CREATE OR REPLACE FUNCTION get_kds_history_v2(
  p_limit INT DEFAULT 20,
  p_outlet_id UUID DEFAULT '11111111-1111-1111-1111-111111111111',
  p_station TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_result JSONB;
BEGIN
  SELECT COALESCE(jsonb_agg(order_row), '[]'::jsonb)
  INTO v_result
  FROM (
    SELECT jsonb_build_object(
      'id', o.id,
      'orderNumber', o.order_number,
      'tableNumber', o.table_id,
      'createdAt', o.created_at,
      'status', o.status,
      'priority', CASE WHEN o.is_rush THEN 'rush' ELSE 'normal' END,
      'items', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', oi.id,
          'productName', COALESCE(oi.product_name, 'Unknown'),
          'quantity', COALESCE(oi.quantity, 1),
          'modifiers', COALESCE(oi.modifiers, '[]'::jsonb),
          'notes', COALESCE(oi.notes, ''),
          'station', COALESCE(oi.station, 'general'),
          'status', COALESCE(oi.status, 'ready')
        ))
        FROM order_items oi
        WHERE oi.order_id = o.id
      ), '[]'::jsonb)
    ) AS order_row
    FROM orders o
    WHERE o.outlet_id = p_outlet_id
      AND o.status IN ('completed', 'served', 'archived')
      AND (p_station IS NULL OR EXISTS (
        SELECT 1 FROM order_items oi2
        WHERE oi2.order_id = o.id
          AND LOWER(oi2.station) = LOWER(p_station)
      ))
    ORDER BY o.created_at DESC
    LIMIT p_limit
  ) sub;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
