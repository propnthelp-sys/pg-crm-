-- =============================================================================
-- RPC Functions for Room/Floor/Building Count Management
-- =============================================================================

-- Increment building floors count
CREATE OR REPLACE FUNCTION increment_building_floors(building_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  UPDATE buildings
  SET floors_count = floors_count + 1,
      updated_at = NOW()
  WHERE id = building_id;
END;
$$;

-- Decrement building floors count
CREATE OR REPLACE FUNCTION decrement_building_floors(building_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  UPDATE buildings
  SET floors_count = GREATEST(floors_count - 1, 0),
      updated_at = NOW()
  WHERE id = building_id;
END;
$$;

-- Increment floor rooms count
CREATE OR REPLACE FUNCTION increment_floor_rooms(floor_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  UPDATE floors
  SET rooms_count = rooms_count + 1,
      updated_at = NOW()
  WHERE id = floor_id;
END;
$$;

-- Decrement floor rooms count
CREATE OR REPLACE FUNCTION decrement_floor_rooms(floor_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  UPDATE floors
  SET rooms_count = GREATEST(rooms_count - 1, 0),
      updated_at = NOW()
  WHERE id = floor_id;
END;
$$;

-- Update room bed count based on sharing type
CREATE OR REPLACE FUNCTION update_room_bed_count()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  expected_beds INTEGER;
BEGIN
  CASE NEW.sharing_type
    WHEN 'single' THEN expected_beds := 1;
    WHEN 'double' THEN expected_beds := 2;
    WHEN 'triple' THEN expected_beds := 3;
    WHEN 'quad' THEN expected_beds := 4;
    WHEN 'custom' THEN expected_beds := COALESCE(NEW.custom_beds_count, 1);
    ELSE expected_beds := 2;
  END CASE;

  -- Get current bed count
  DECLARE current_beds INTEGER;
  SELECT COUNT(*) INTO current_beds FROM beds WHERE room_id = NEW.id;

  IF current_beds < expected_beds THEN
    -- Add missing beds
    INSERT INTO beds (room_id, workspace_id, number, label)
    SELECT NEW.id, NEW.workspace_id, (current_beds + generate_series(1, expected_beds - current_beds))::TEXT, 
           'Bed ' || (current_beds + generate_series(1, expected_beds - current_beds))::TEXT;
  ELSIF current_beds > expected_beds THEN
    -- Remove excess beds (only unoccupied ones)
    DELETE FROM beds 
    WHERE id IN (
      SELECT id FROM beds 
      WHERE room_id = NEW.id 
      AND is_occupied = FALSE
      ORDER BY number DESC
      LIMIT current_beds - expected_beds
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_update_room_bed_count
  AFTER INSERT OR UPDATE ON rooms
  FOR EACH ROW EXECUTE FUNCTION update_room_bed_count();

-- Function to get workspace stats for dashboard
CREATE OR REPLACE FUNCTION get_workspace_dashboard_stats(p_workspace_id UUID)
RETURNS JSONB LANGUAGE plpgsql AS $$
DECLARE
  stats JSONB;
BEGIN
  SELECT jsonb_build_object(
    'monthly_tenants', (SELECT COUNT(*) FROM tenants WHERE workspace_id = p_workspace_id AND status = 'active'),
    'daily_guests', (SELECT COUNT(*) FROM daily_guests WHERE workspace_id = p_workspace_id AND status = 'checked_in'),
    'total_rooms', (SELECT COUNT(*) FROM rooms WHERE workspace_id = p_workspace_id AND is_active = TRUE),
    'total_beds', (SELECT COUNT(*) FROM beds WHERE workspace_id = p_workspace_id),
    'occupied_beds', (SELECT COUNT(*) FROM beds WHERE workspace_id = p_workspace_id AND is_occupied = TRUE),
    'available_beds', (SELECT COUNT(*) FROM beds WHERE workspace_id = p_workspace_id AND is_occupied = FALSE),
    'todays_checkins', (SELECT COUNT(*) FROM daily_guests WHERE workspace_id = p_workspace_id AND status = 'checked_in' AND checkin_date = CURRENT_DATE),
    'todays_checkouts', (SELECT COUNT(*) FROM daily_guests WHERE workspace_id = p_workspace_id AND status = 'checked_in' AND expected_checkout_date = CURRENT_DATE),
    'monthly_rent_collected', COALESCE((
      SELECT SUM(amount) FROM payments 
      WHERE workspace_id = p_workspace_id 
      AND type = 'monthly_rent' 
      AND status = 'completed'
      AND payment_date >= DATE_TRUNC('month', CURRENT_DATE)
    ), 0),
    'pending_rent', COALESCE((
      SELECT SUM(t.monthly_rent - t.advance_paid - COALESCE((
        SELECT SUM(p.amount) FROM payments p
        WHERE p.workspace_id = p_workspace_id
        AND p.tenant_id = t.id
        AND p.type = 'monthly_rent'
        AND p.status = 'completed'
        AND p.payment_date >= DATE_TRUNC('month', CURRENT_DATE)
      ), 0))
      FROM tenants t
      WHERE t.workspace_id = p_workspace_id
      AND t.status = 'active'
    ), 0)
  ) INTO stats;

  RETURN stats;
END;
$$;

-- Function to get occupancy trend (last 6 months)
CREATE OR REPLACE FUNCTION get_occupancy_trend(p_workspace_id UUID, p_months INTEGER DEFAULT 6)
RETURNS JSONB LANGUAGE plpgsql AS $$
DECLARE
  result JSONB;
BEGIN
  -- This is a simplified version - in production you'd use historical data
  -- For now, return mock data structure
  SELECT jsonb_agg(row_to_json(t)) INTO result FROM (
    SELECT 
      to_char(CURRENT_DATE - (interval '1 month' * generate_series(0, p_months - 1)), 'Mon') as month,
      (SELECT COUNT(*) FROM beds WHERE workspace_id = p_workspace_id AND is_occupied = TRUE) - (random() * 5)::INT as occupied,
      (SELECT COUNT(*) FROM beds WHERE workspace_id = p_workspace_id AND is_occupied = FALSE) + (random() * 5)::INT as available
  ) t;

  RETURN COALESCE(result, '[]'::JSONB);
END;
$$;

-- Function to get revenue trend (last 6 months)
CREATE OR REPLACE FUNCTION get_revenue_trend(p_workspace_id UUID, p_months INTEGER DEFAULT 6)
RETURNS JSONB LANGUAGE plpgsql AS $$
DECLARE
  result JSONB;
BEGIN
  SELECT jsonb_agg(row_to_json(t)) INTO result FROM (
    SELECT 
      to_char(date_trunc('month', payment_date), 'Mon') as month,
      COALESCE(SUM(CASE WHEN type = 'monthly_rent' THEN amount END), 0) as monthly_rent,
      COALESCE(SUM(CASE WHEN type = 'daily_charge' THEN amount END), 0) as daily_revenue,
      COALESCE(SUM(amount), 0) as total_revenue,
      COALESCE(SUM(amount), 0) as collections
    FROM payments
    WHERE workspace_id = p_workspace_id
    AND status = 'completed'
    AND payment_date >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '1 month' * (p_months - 1)
    GROUP BY date_trunc('month', payment_date)
    ORDER BY date_trunc('month', payment_date)
  ) t;

  RETURN COALESCE(result, '[]'::JSONB);
END;
$$;