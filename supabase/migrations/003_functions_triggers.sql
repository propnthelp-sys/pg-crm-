-- =============================================================================
-- Functions and Triggers for PG-CRM
-- Auto-checkout, data cleanup, and business logic
-- =============================================================================

-- =============================================================================
-- UTILITY FUNCTIONS
-- =============================================================================

-- Generate tenant number (TN-XXXXXX)
CREATE OR REPLACE FUNCTION generate_tenant_number(workspace_uuid UUID)
RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  next_num INTEGER;
  tenant_num TEXT;
BEGIN
  SELECT COALESCE(MAX(CAST(SUBSTRING(tenant_number FROM 'TN-(\d+)') AS INTEGER)), 0) + 1
  INTO next_num
  FROM tenants
  WHERE workspace_id = workspace_uuid;
  
  tenant_num := 'TN-' || LPAD(next_num::TEXT, 6, '0');
  RETURN tenant_num;
END;
$$;

-- Generate guest number (DG-XXXXXX)
CREATE OR REPLACE FUNCTION generate_guest_number(workspace_uuid UUID)
RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  next_num INTEGER;
  guest_num TEXT;
BEGIN
  SELECT COALESCE(MAX(CAST(SUBSTRING(guest_number FROM 'DG-(\d+)') AS INTEGER)), 0) + 1
  INTO next_num
  FROM daily_guests
  WHERE workspace_id = workspace_uuid;
  
  guest_num := 'DG-' || LPAD(next_num::TEXT, 6, '0');
  RETURN guest_num;
END;
$$;

-- Generate payment number (PAY-XXXXXX)
CREATE OR REPLACE FUNCTION generate_payment_number(workspace_uuid UUID)
RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  next_num INTEGER;
  pay_num TEXT;
BEGIN
  SELECT COALESCE(MAX(CAST(SUBSTRING(payment_number FROM 'PAY-(\d+)') AS INTEGER)), 0) + 1
  INTO next_num
  FROM payments
  WHERE workspace_id = workspace_uuid;
  
  pay_num := 'PAY-' || LPAD(next_num::TEXT, 6, '0');
  RETURN pay_num;
END;
$$;

-- =============================================================================
-- TRIGGER FUNCTIONS FOR AUTO NUMBER GENERATION
-- =============================================================================

CREATE OR REPLACE FUNCTION set_tenant_number()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.tenant_number IS NULL OR NEW.tenant_number = '' THEN
    NEW.tenant_number := generate_tenant_number(NEW.workspace_id);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_set_tenant_number
  BEFORE INSERT ON tenants
  FOR EACH ROW EXECUTE FUNCTION set_tenant_number();

CREATE OR REPLACE FUNCTION set_guest_number()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.guest_number IS NULL OR NEW.guest_number = '' THEN
    NEW.guest_number := generate_guest_number(NEW.workspace_id);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_set_guest_number
  BEFORE INSERT ON daily_guests
  FOR EACH ROW EXECUTE FUNCTION set_guest_number();

CREATE OR REPLACE FUNCTION set_payment_number()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.payment_number IS NULL OR NEW.payment_number = '' THEN
    NEW.payment_number := generate_payment_number(NEW.workspace_id);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_set_payment_number
  BEFORE INSERT ON payments
  FOR EACH ROW EXECUTE FUNCTION set_payment_number();

-- =============================================================================
-- BED OCCUPANCY MANAGEMENT
-- =============================================================================

-- Update bed occupancy when tenant is assigned/removed
CREATE OR REPLACE FUNCTION update_bed_occupancy_on_tenant_change()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  -- Handle old bed
  IF OLD.bed_id IS NOT NULL AND (NEW.bed_id IS NULL OR OLD.bed_id != NEW.bed_id) THEN
    UPDATE beds SET 
      is_occupied = FALSE,
      current_tenant_id = NULL,
      updated_at = NOW()
    WHERE id = OLD.bed_id;
  END IF;
  
  -- Handle new bed
  IF NEW.bed_id IS NOT NULL AND (OLD.bed_id IS NULL OR OLD.bed_id != NEW.bed_id) THEN
    UPDATE beds SET 
      is_occupied = TRUE,
      current_tenant_id = NEW.id,
      current_guest_id = NULL,
      updated_at = NOW()
    WHERE id = NEW.bed_id;
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_bed_occupancy_tenant
  AFTER INSERT OR UPDATE ON tenants
  FOR EACH ROW EXECUTE FUNCTION update_bed_occupancy_on_tenant_change();

-- Update bed occupancy when guest is assigned/removed
CREATE OR REPLACE FUNCTION update_bed_occupancy_on_guest_change()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  -- Handle old bed
  IF OLD.bed_id IS NOT NULL AND (NEW.bed_id IS NULL OR OLD.bed_id != NEW.bed_id) THEN
    UPDATE beds SET 
      is_occupied = FALSE,
      current_guest_id = NULL,
      updated_at = NOW()
    WHERE id = OLD.bed_id;
  END IF;
  
  -- Handle new bed
  IF NEW.bed_id IS NOT NULL AND (OLD.bed_id IS NULL OR OLD.bed_id != NEW.bed_id) THEN
    UPDATE beds SET 
      is_occupied = TRUE,
      current_guest_id = NEW.id,
      current_tenant_id = NULL,
      updated_at = NOW()
    WHERE id = NEW.bed_id;
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_bed_occupancy_guest
  AFTER INSERT OR UPDATE ON daily_guests
  FOR EACH ROW EXECUTE FUNCTION update_bed_occupancy_on_guest_change();

-- =============================================================================
-- AUTO CHECKOUT FOR DAILY GUESTS
-- =============================================================================

-- Check and auto-checkout expired daily guests
CREATE OR REPLACE FUNCTION auto_checkout_expired_guests()
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  guest_record RECORD;
  ws_settings JSONB;
  auto_checkout_time TIME;
  cleanup_log_id UUID;
BEGIN
  -- Get all workspaces that have daily guests and auto-checkout enabled
  FOR guest_record IN 
    SELECT dg.*, pw.settings
    FROM daily_guests dg
    JOIN pg_workspaces pw ON pw.id = dg.workspace_id
    WHERE dg.status = 'checked_in'
    AND dg.auto_checkout_scheduled = TRUE
    AND pw.settings->>'allow_daily_guests' = 'true'
  LOOP
    -- Parse auto_checkout_time from settings
    auto_checkout_time := (guest_record.settings->>'auto_checkout_time')::TIME;
    IF auto_checkout_time IS NULL THEN
      auto_checkout_time := '11:00'::TIME;
    END IF;
    
    -- Check if current time (Asia/Kolkata) is past expected checkout
    -- We compare date + time in UTC, adjusting for Asia/Kolkata (UTC+5:30)
    IF (guest_record.expected_checkout_date + guest_record.expected_checkout_time) <= (NOW() AT TIME ZONE 'UTC') THEN
      -- Start cleanup log
      INSERT INTO cleanup_logs (workspace_id, guest_id, action, status, details, executed_at)
      VALUES (guest_record.workspace_id, guest_record.id, 'both', 'partial', 
        jsonb_build_object('guest_number', guest_record.guest_number, 'expected_checkout', guest_record.expected_checkout_date + guest_record.expected_checkout_time),
        NOW())
      RETURNING id INTO cleanup_log_id;
      
      -- Auto checkout the guest
      UPDATE daily_guests SET
        status = 'checked_out',
        checkout_date = CURRENT_DATE,
        checkout_time = auto_checkout_time,
        auto_checkout_scheduled = FALSE,
        updated_at = NOW()
      WHERE id = guest_record.id;
      
      -- Release bed
      UPDATE beds SET
        is_occupied = FALSE,
        current_guest_id = NULL,
        updated_at = NOW()
      WHERE id = guest_record.bed_id;
      
      -- Update cleanup log
      UPDATE cleanup_logs SET
        status = 'success',
        details = details || jsonb_build_object('checkout_time', auto_checkout_time),
        completed_at = NOW()
      WHERE id = cleanup_log_id;
    END IF;
  END LOOP;
END;
$$;

-- =============================================================================
-- DATA CLEANUP (24 hours after checkout)
-- =============================================================================

-- Clean up personal data for checked-out daily guests after retention period
CREATE OR REPLACE FUNCTION cleanup_expired_guest_data()
RETURNS VOID LANGUAGE plpgsql AS $$DECLARE
  guest_record RECORD;
  ws_settings JSONB;
  retention_days INTEGER;
  cleanup_log_id UUID;
BEGIN
  FOR guest_record IN
    SELECT dg.*, pw.settings
    FROM daily_guests dg
    JOIN pg_workspaces pw ON pw.id = dg.workspace_id
    WHERE dg.status = 'checked_out'
    AND dg.data_cleaned_up = FALSE
    AND dg.cleanup_scheduled = TRUE
  LOOP
    retention_days := COALESCE((guest_record.settings->>'data_retention_days')::INTEGER, 30);
    
    -- Check if retention period has passed (24 hours = 1 day for personal data)
    IF guest_record.checkout_date + INTERVAL '1 day' <= CURRENT_DATE THEN
      INSERT INTO cleanup_logs (workspace_id, guest_id, action, status, details, executed_at)
      VALUES (guest_record.workspace_id, guest_record.id, 'data_cleanup', 'partial',
        jsonb_build_object('guest_number', guest_record.guest_number, 'checkout_date', guest_record.checkout_date),
        NOW())
      RETURNING id INTO cleanup_log_id;
      
      -- Update daily_guests - remove personal data, keep financial/audit data
      UPDATE daily_guests SET
        full_name = 'Guest #' || SUBSTRING(guest_number FROM 'DG-(\d+)'),
        phone = NULL,
        email = NULL,
        address = NULL,
        id_document_type = NULL,
        id_document_number = NULL,
        photo_url = NULL,
        photo_drive_file_id = NULL,
        data_cleaned_up = TRUE,
        cleanup_scheduled = FALSE,
        updated_at = NOW()
      WHERE id = guest_record.id;
      
      -- Update cleanup log
      UPDATE cleanup_logs SET
        status = 'success',
        details = details || jsonb_build_object('personal_data_removed', TRUE),
        completed_at = NOW()
      WHERE id = cleanup_log_id;
    END IF;
  END LOOP;
END;
$$;

-- =============================================================================
-- SCHEDULED JOB: Run every 15 minutes via pg_cron or external cron
-- =============================================================================

-- Combined function to run both auto-checkout and data cleanup
CREATE OR REPLACE FUNCTION run_scheduled_cleanup()
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  -- Run auto-checkout first
  PERFORM auto_checkout_expired_guests();
  
  -- Then run data cleanup
  PERFORM cleanup_expired_guest_data();
END;
$$;

-- =============================================================================
-- AUDIT LOG TRIGGERS
-- =============================================================================

CREATE OR REPLACE FUNCTION log_audit_change()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  workspace_uuid UUID;
  action_type TEXT;
  entity_type TEXT;
  entity_id UUID;
  old_json JSONB;
  new_json JSONB;
BEGIN
  -- Skip if this is an audit_log table itself
  IF TG_TABLE_NAME = 'audit_logs' THEN
    RETURN NEW;
  END IF;

  -- Determine workspace_id
  IF TG_TABLE_NAME = 'pg_workspaces' THEN
    workspace_uuid := NEW.id;
  ELSIF TG_TABLE_NAME = 'pg_workspace_members' THEN
    workspace_uuid := NEW.workspace_id;
  ELSE
    workspace_uuid := COALESCE(NEW.workspace_id, OLD.workspace_id);
  END IF;

  -- Determine action
  action_type := TG_OP;
  entity_type := TG_TABLE_NAME;
  entity_id := COALESCE(NEW.id, OLD.id);

  -- Prepare old/new data (exclude sensitive fields)
  old_json := CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END;
  new_json := CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) ELSE NULL END;

  -- Remove sensitive fields from audit log
  IF old_json IS NOT NULL THEN
    old_json := old_json - 'google_access_token' - 'google_refresh_token' - 'aadhaar_number';
  END IF;
  IF new_json IS NOT NULL THEN
    new_json := new_json - 'google_access_token' - 'google_refresh_token' - 'aadhaar_number';
  END IF;

  -- Insert audit log (async via pg_notify or direct insert)
  INSERT INTO audit_logs (workspace_id, user_id, action, entity_type, entity_id, old_data, new_data, created_at)
  VALUES (workspace_uuid, auth.uid(), action_type, entity_type, entity_id, old_json, new_json, NOW());

  RETURN NEW;
END;
$$;

-- Apply audit triggers to key tables
CREATE TRIGGER audit_pg_workspaces AFTER INSERT OR UPDATE OR DELETE ON pg_workspaces FOR EACH ROW EXECUTE FUNCTION log_audit_change();
CREATE TRIGGER audit_pg_workspace_members AFTER INSERT OR UPDATE OR DELETE ON pg_workspace_members FOR EACH ROW EXECUTE FUNCTION log_audit_change();
CREATE TRIGGER audit_buildings AFTER INSERT OR UPDATE OR DELETE ON buildings FOR EACH ROW EXECUTE FUNCTION log_audit_change();
CREATE TRIGGER audit_floors AFTER INSERT OR UPDATE OR DELETE ON floors FOR EACH ROW EXECUTE FUNCTION log_audit_change();
CREATE TRIGGER audit_rooms AFTER INSERT OR UPDATE OR DELETE ON rooms FOR EACH ROW EXECUTE FUNCTION log_audit_change();
CREATE TRIGGER audit_beds AFTER INSERT OR UPDATE OR DELETE ON beds FOR EACH ROW EXECUTE FUNCTION log_audit_change();
CREATE TRIGGER audit_tenants AFTER INSERT OR UPDATE OR DELETE ON tenants FOR EACH ROW EXECUTE FUNCTION log_audit_change();
CREATE TRIGGER audit_daily_guests AFTER INSERT OR UPDATE OR DELETE ON daily_guests FOR EACH ROW EXECUTE FUNCTION log_audit_change();
CREATE TRIGGER audit_payments AFTER INSERT OR UPDATE OR DELETE ON payments FOR EACH ROW EXECUTE FUNCTION log_audit_change();
CREATE TRIGGER audit_registration_requests AFTER INSERT OR UPDATE OR DELETE ON registration_requests FOR EACH ROW EXECUTE FUNCTION log_audit_change();

-- =============================================================================
-- INDEXES FOR PERFORMANCE
-- =============================================================================

-- Composite indexes for common queries
CREATE INDEX idx_tenants_workspace_status ON tenants(workspace_id, status);
CREATE INDEX idx_daily_guests_workspace_status ON daily_guests(workspace_id, status);
CREATE INDEX idx_payments_workspace_date ON payments(workspace_id, payment_date DESC);
CREATE INDEX idx_registration_requests_workspace_status ON registration_requests(workspace_id, status);
CREATE INDEX idx_audit_logs_workspace_created ON audit_logs(workspace_id, created_at DESC);
CREATE INDEX idx_cleanup_logs_workspace_executed ON cleanup_logs(workspace_id, executed_at DESC);

-- Partial indexes for active records
CREATE INDEX idx_beds_occupied_workspace ON beds(workspace_id) WHERE is_occupied = TRUE;
CREATE INDEX idx_tenants_active_workspace ON tenants(workspace_id) WHERE status = 'active';
CREATE INDEX idx_daily_guests_checked_in_workspace ON daily_guests(workspace_id) WHERE status = 'checked_in';

-- =============================================================================
-- GRANT PERMISSIONS FOR SERVICE ROLE
-- =============================================================================

-- These are needed for server-side operations (cron jobs, webhooks)
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- =============================================================================
-- COMMENTS
-- =============================================================================

COMMENT ON FUNCTION auto_checkout_expired_guests() IS 'Automatically checks out daily guests past their expected checkout time';
COMMENT ON FUNCTION cleanup_expired_guest_data() IS 'Removes personal data 24h after daily guest checkout, retains financial data';
COMMENT ON FUNCTION run_scheduled_cleanup() IS 'Combined function for cron jobs - runs both auto-checkout and data cleanup';
COMMENT ON FUNCTION log_audit_change() IS 'Generic audit log trigger for all entity changes';