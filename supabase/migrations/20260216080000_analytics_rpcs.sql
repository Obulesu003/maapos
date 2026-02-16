-- Analytics materialized views and RPC functions

-- Daily sales summary materialized view
CREATE MATERIALIZED VIEW IF NOT EXISTS daily_sales_summary AS
SELECT
  outlet_id,
  DATE(created_at) AS sale_date,
  COUNT(*) AS order_count,
  SUM(total_amount) AS total_revenue,
  AVG(total_amount) AS avg_order_value,
  COUNT(DISTINCT customer_id) AS unique_customers,
  SUM(CASE WHEN order_type = 'dine_in' THEN 1 ELSE 0 END) AS dine_in_count,
  SUM(CASE WHEN order_type = 'takeaway' THEN 1 ELSE 0 END) AS takeaway_count,
  SUM(CASE WHEN order_type = 'delivery' THEN 1 ELSE 0 END) AS delivery_count
FROM orders
WHERE status != 'cancelled'
GROUP BY outlet_id, DATE(created_at);

CREATE UNIQUE INDEX IF NOT EXISTS idx_daily_sales_summary
  ON daily_sales_summary(outlet_id, sale_date);

-- Function to refresh materialized view
CREATE OR REPLACE FUNCTION refresh_daily_sales()
RETURNS void AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY daily_sales_summary;
END;
$$ LANGUAGE plpgsql;

-- Hourly sales pattern
CREATE OR REPLACE FUNCTION get_hourly_sales_pattern(
  p_outlet_id UUID,
  p_days INTEGER DEFAULT 30
)
RETURNS TABLE(hour INTEGER, avg_orders NUMERIC, avg_revenue NUMERIC) AS $$
BEGIN
  RETURN QUERY
  SELECT
    EXTRACT(HOUR FROM o.created_at)::INTEGER AS hour,
    ROUND(COUNT(*)::NUMERIC / GREATEST(p_days, 1), 1) AS avg_orders,
    ROUND(COALESCE(AVG(o.total_amount), 0)::NUMERIC, 2) AS avg_revenue
  FROM orders o
  WHERE o.outlet_id = p_outlet_id
    AND o.created_at > NOW() - (p_days || ' days')::INTERVAL
    AND o.status != 'cancelled'
  GROUP BY EXTRACT(HOUR FROM o.created_at)
  ORDER BY hour;
END;
$$ LANGUAGE plpgsql;

-- Top selling products
CREATE OR REPLACE FUNCTION get_top_products(
  p_outlet_id UUID,
  p_days INTEGER DEFAULT 30,
  p_limit INTEGER DEFAULT 10
)
RETURNS TABLE(product_id UUID, product_name TEXT, quantity_sold BIGINT, total_revenue NUMERIC) AS $$
BEGIN
  RETURN QUERY
  SELECT
    oi.product_id,
    oi.name::TEXT AS product_name,
    SUM(oi.quantity)::BIGINT AS quantity_sold,
    SUM(oi.quantity * oi.price)::NUMERIC AS total_revenue
  FROM order_items oi
  JOIN orders o ON o.id = oi.order_id
  WHERE o.outlet_id = p_outlet_id
    AND o.created_at > NOW() - (p_days || ' days')::INTERVAL
    AND o.status != 'cancelled'
  GROUP BY oi.product_id, oi.name
  ORDER BY quantity_sold DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- Revenue by category
CREATE OR REPLACE FUNCTION get_category_revenue(
  p_outlet_id UUID,
  p_days INTEGER DEFAULT 30
)
RETURNS TABLE(category_id UUID, category_name TEXT, order_count BIGINT, total_revenue NUMERIC) AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.category_id,
    COALESCE(c.name, 'Uncategorized')::TEXT AS category_name,
    COUNT(DISTINCT o.id)::BIGINT AS order_count,
    SUM(oi.quantity * oi.price)::NUMERIC AS total_revenue
  FROM order_items oi
  JOIN orders o ON o.id = oi.order_id
  JOIN products p ON p.id = oi.product_id
  LEFT JOIN categories c ON c.id = p.category_id
  WHERE o.outlet_id = p_outlet_id
    AND o.created_at > NOW() - (p_days || ' days')::INTERVAL
    AND o.status != 'cancelled'
  GROUP BY p.category_id, c.name
  ORDER BY total_revenue DESC;
END;
$$ LANGUAGE plpgsql;
