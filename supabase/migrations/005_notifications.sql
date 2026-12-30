-- =============================================================================
-- Notifications Table
-- In-app notification system for PG-CRM
-- =============================================================================

CREATE TYPE notification_type AS ENUM (
  'new_registration',
  'registration_approved',
  'registration_rejected',
  'existing_tenant_update',
  'daily_guest_checkin',
  'daily_guest_checkout',
  'upcoming_checkout',
  'checkout_completed',
  'rent_due_reminder',
  'overdue_rent_reminder',
  'payment_received',
  'google_drive_error',
  'auto_checkout_completed',
  'data_cleanup_completed'
);

CREATE TYPE notification_priority AS ENUM ('low', 'normal', 'high', 'urgent');

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID NOT NULL REFERENCES pg_workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type notification_type NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  data JSONB DEFAULT '{}'::jsonb,
  priority notification_priority NOT NULL DEFAULT 'normal',
  read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_workspace_user ON notifications(workspace_id, user_id);
CREATE INDEX idx_notifications_user_read ON notifications(user_id, read);
CREATE INDEX idx_notifications_created ON notifications(created_at DESC);
CREATE INDEX idx_notifications_type ON notifications(type);

-- Enable RLS
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can view own notifications" ON notifications
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can update own notifications" ON notifications
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "System can insert notifications" ON notifications
  FOR INSERT WITH CHECK (true);

-- Trigger for read_at timestamp
CREATE OR REPLACE FUNCTION set_notification_read_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.read = TRUE AND OLD.read = FALSE THEN
    NEW.read_at = NOW();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_notification_read_at
  BEFORE UPDATE ON notifications
  FOR EACH ROW
  WHEN (OLD.read = FALSE AND NEW.read = TRUE)
  EXECUTE FUNCTION set_notification_read_at();

-- Updated at trigger (not needed for notifications as they're immutable after creation)

-- Grant for service role
GRANT ALL ON notifications TO service_role;