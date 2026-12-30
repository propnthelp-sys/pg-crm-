-- =============================================================================
-- Row Level Security Policies
-- Multi-tenant data isolation for PG-CRM
-- =============================================================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE pg_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE pg_workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE floors ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE beds ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE registration_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE google_drive_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE cleanup_logs ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- HELPER FUNCTIONS
-- =============================================================================

-- Get current user's workspace IDs (where they have access)
CREATE OR REPLACE FUNCTION get_user_workspace_ids()
RETURNS UUID[] LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT ARRAY(
    SELECT pwm.workspace_id
    FROM pg_workspace_members pwm
    JOIN profiles p ON p.id = pwm.user_id
    WHERE pwm.user_id = auth.uid()
    AND pwm.is_active = TRUE
    AND p.role IN ('super_admin', 'pg_owner', 'staff')
  );
$$;

-- Check if user is super_admin
CREATE OR REPLACE FUNCTION is_super_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'super_admin'
  );
$$;

-- Check if user is workspace owner
CREATE OR REPLACE FUNCTION is_workspace_owner(workspace_uuid UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM pg_workspaces
    WHERE id = workspace_uuid AND owner_id = auth.uid()
  );
$$;

-- Check if user is workspace member with specific permission
CREATE OR REPLACE FUNCTION has_workspace_permission(workspace_uuid UUID, permission_key TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM pg_workspace_members pwm
    WHERE pwm.workspace_id = workspace_uuid
    AND pwm.user_id = auth.uid()
    AND pwm.is_active = TRUE
    AND (
      pwm.role = 'owner'
      OR (pwm.role = 'admin' AND pwm.permissions->>permission_key = 'true')
      OR (pwm.role = 'staff' AND pwm.permissions->>permission_key = 'true')
    )
  );
$$;

-- =============================================================================
-- PROFILES POLICIES
-- =============================================================================

-- Users can view their own profile
CREATE POLICY "Users can view own profile" ON profiles
  FOR SELECT USING (id = auth.uid());

-- Users can update their own profile
CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (id = auth.uid());

-- Super admins can view all profiles
CREATE POLICY "Super admins can view all profiles" ON profiles
  FOR SELECT USING (is_super_admin());

-- =============================================================================
-- PG WORKSPACES POLICIES
-- =============================================================================

-- Super admins can view all workspaces
CREATE POLICY "Super admins can view all workspaces" ON pg_workspaces
  FOR SELECT USING (is_super_admin());

-- Workspace owners can view their workspaces
CREATE POLICY "Workspace owners can view own workspaces" ON pg_workspaces
  FOR SELECT USING (owner_id = auth.uid());

-- Workspace members can view their workspaces
CREATE POLICY "Workspace members can view workspaces" ON pg_workspaces
  FOR SELECT USING (
    id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE)
  );

-- Super admins can create workspaces
CREATE POLICY "Super admins can create workspaces" ON pg_workspaces
  FOR INSERT WITH CHECK (is_super_admin());

-- Workspace owners can update their workspaces
CREATE POLICY "Workspace owners can update own workspaces" ON pg_workspaces
  FOR UPDATE USING (owner_id = auth.uid());

-- Super admins can update any workspace
CREATE POLICY "Super admins can update workspaces" ON pg_workspaces
  FOR UPDATE USING (is_super_admin());

-- =============================================================================
-- PG WORKSPACE MEMBERS POLICIES
-- =============================================================================

-- Super admins can view all members
CREATE POLICY "Super admins can view all members" ON pg_workspace_members
  FOR SELECT USING (is_super_admin());

-- Workspace owners can view all members in their workspaces
CREATE POLICY "Workspace owners can view members" ON pg_workspace_members
  FOR SELECT USING (
    workspace_id IN (SELECT id FROM pg_workspaces WHERE owner_id = auth.uid())
  );

-- Users can view their own memberships
CREATE POLICY "Users can view own memberships" ON pg_workspace_members
  FOR SELECT USING (user_id = auth.uid());

-- Super admins can manage members
CREATE POLICY "Super admins can manage members" ON pg_workspace_members
  FOR ALL USING (is_super_admin());

-- Workspace owners can manage members in their workspaces
CREATE POLICY "Workspace owners can manage members" ON pg_workspace_members
  FOR ALL USING (
    workspace_id IN (SELECT id FROM pg_workspaces WHERE owner_id = auth.uid())
  );

-- =============================================================================
-- BUILDINGS POLICIES
-- =============================================================================

-- Super admins can view all buildings
CREATE POLICY "Super admins can view all buildings" ON buildings
  FOR SELECT USING (is_super_admin());

-- Workspace members can view buildings in their workspaces
CREATE POLICY "Workspace members can view buildings" ON buildings
  FOR SELECT USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE)
  );

-- Workspace owners/admins can manage buildings
CREATE POLICY "Workspace admins can manage buildings" ON buildings
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE AND (role IN ('owner', 'admin') OR permissions->>'can_manage_rooms' = 'true'))
  );

-- =============================================================================
-- FLOORS POLICIES
-- =============================================================================

CREATE POLICY "Super admins can view all floors" ON floors
  FOR SELECT USING (is_super_admin());

CREATE POLICY "Workspace members can view floors" ON floors
  FOR SELECT USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE)
  );

CREATE POLICY "Workspace admins can manage floors" ON floors
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE AND (role IN ('owner', 'admin') OR permissions->>'can_manage_rooms' = 'true'))
  );

-- =============================================================================
-- ROOMS POLICIES
-- =============================================================================

CREATE POLICY "Super admins can view all rooms" ON rooms
  FOR SELECT USING (is_super_admin());

CREATE POLICY "Workspace members can view rooms" ON rooms
  FOR SELECT USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE)
  );

CREATE POLICY "Workspace admins can manage rooms" ON rooms
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE AND (role IN ('owner', 'admin') OR permissions->>'can_manage_rooms' = 'true'))
  );

-- =============================================================================
-- BEDS POLICIES
-- =============================================================================

CREATE POLICY "Super admins can view all beds" ON beds
  FOR SELECT USING (is_super_admin());

CREATE POLICY "Workspace members can view beds" ON beds
  FOR SELECT USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE)
  );

CREATE POLICY "Workspace admins can manage beds" ON beds
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE AND (role IN ('owner', 'admin') OR permissions->>'can_manage_rooms' = 'true'))
  );

-- =============================================================================
-- TENANTS POLICIES
-- =============================================================================

CREATE POLICY "Super admins can view all tenants" ON tenants
  FOR SELECT USING (is_super_admin());

CREATE POLICY "Workspace members can view tenants" ON tenants
  FOR SELECT USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE)
  );

CREATE POLICY "Workspace admins can manage tenants" ON tenants
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE AND (role IN ('owner', 'admin') OR permissions->>'can_manage_tenants' = 'true'))
  );

-- Staff with tenant permission can create/update tenants
CREATE POLICY "Staff can create tenants" ON tenants
  FOR INSERT WITH CHECK (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE AND (role IN ('owner', 'admin') OR permissions->>'can_manage_tenants' = 'true'))
  );

-- =============================================================================
-- DAILY GUESTS POLICIES
-- =============================================================================

CREATE POLICY "Super admins can view all daily guests" ON daily_guests
  FOR SELECT USING (is_super_admin());

CREATE POLICY "Workspace members can view daily guests" ON daily_guests
  FOR SELECT USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE)
  );

CREATE POLICY "Workspace staff can manage daily guests" ON daily_guests
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE AND (role IN ('owner', 'admin') OR permissions->>'can_manage_daily_guests' = 'true'))
  );

-- =============================================================================
-- PAYMENTS POLICIES
-- =============================================================================

CREATE POLICY "Super admins can view all payments" ON payments
  FOR SELECT USING (is_super_admin());

CREATE POLICY "Workspace members can view payments" ON payments
  FOR SELECT USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE)
  );

CREATE POLICY "Workspace staff can manage payments" ON payments
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE AND (role IN ('owner', 'admin') OR permissions->>'can_manage_payments' = 'true'))
  );

-- =============================================================================
-- REGISTRATION REQUESTS POLICIES
-- =============================================================================

CREATE POLICY "Super admins can view all registrations" ON registration_requests
  FOR SELECT USING (is_super_admin());

CREATE POLICY "Workspace members can view registrations" ON registration_requests
  FOR SELECT USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE)
  );

-- Public can create registration requests (via QR code)
CREATE POLICY "Public can create registration requests" ON registration_requests
  FOR INSERT WITH CHECK (true);

-- Workspace admins can update registration requests
CREATE POLICY "Workspace admins can update registrations" ON registration_requests
  FOR UPDATE USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE AND (role IN ('owner', 'admin') OR permissions->>'can_manage_tenants' = 'true'))
  );

-- =============================================================================
-- GOOGLE DRIVE FILES POLICIES
-- =============================================================================

CREATE POLICY "Super admins can view all drive files" ON google_drive_files
  FOR SELECT USING (is_super_admin());

CREATE POLICY "Workspace members can view drive files" ON google_drive_files
  FOR SELECT USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE AND (role IN ('owner', 'admin') OR permissions->>'can_access_google_drive' = 'true'))
  );

CREATE POLICY "Workspace staff can manage drive files" ON google_drive_files
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE AND (role IN ('owner', 'admin') OR permissions->>'can_access_google_drive' = 'true'))
  );

-- =============================================================================
-- AUDIT LOGS POLICIES
-- =============================================================================

CREATE POLICY "Super admins can view all audit logs" ON audit_logs
  FOR SELECT USING (is_super_admin());

CREATE POLICY "Workspace owners can view audit logs" ON audit_logs
  FOR SELECT USING (
    workspace_id IN (SELECT id FROM pg_workspaces WHERE owner_id = auth.uid())
  );

-- System can insert audit logs
CREATE POLICY "System can insert audit logs" ON audit_logs
  FOR INSERT WITH CHECK (true);

-- =============================================================================
-- CLEANUP LOGS POLICIES
-- =============================================================================

CREATE POLICY "Super admins can view all cleanup logs" ON cleanup_logs
  FOR SELECT USING (is_super_admin());

CREATE POLICY "Workspace members can view cleanup logs" ON cleanup_logs
  FOR SELECT USING (
    workspace_id IN (SELECT workspace_id FROM pg_workspace_members WHERE user_id = auth.uid() AND is_active = TRUE)
  );

-- System can insert cleanup logs
CREATE POLICY "System can insert cleanup logs" ON cleanup_logs
  FOR INSERT WITH CHECK (true);

-- =============================================================================
-- UPDATED_AT TRIGGERS
-- =============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_pg_workspaces_updated_at BEFORE UPDATE ON pg_workspaces FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_pg_workspace_members_updated_at BEFORE UPDATE ON pg_workspace_members FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_buildings_updated_at BEFORE UPDATE ON buildings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_floors_updated_at BEFORE UPDATE ON floors FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_rooms_updated_at BEFORE UPDATE ON rooms FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_beds_updated_at BEFORE UPDATE ON beds FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_tenants_updated_at BEFORE UPDATE ON tenants FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_daily_guests_updated_at BEFORE UPDATE ON daily_guests FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_registration_requests_updated_at BEFORE UPDATE ON registration_requests FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();