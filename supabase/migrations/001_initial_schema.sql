-- =============================================================================
-- PG-CRM Database Schema
-- Multi-tenant PG Management System with Row Level Security
-- =============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================================
-- ENUMS
-- =============================================================================

CREATE TYPE user_role AS ENUM ('super_admin', 'pg_owner', 'staff');
CREATE TYPE tenant_status AS ENUM ('active', 'inactive', 'checked_out', 'pending_approval');
CREATE TYPE guest_status AS ENUM ('checked_in', 'checked_out', 'expired', 'cancelled');
CREATE TYPE payment_status AS ENUM ('pending', 'completed', 'failed', 'refunded', 'partial');
CREATE TYPE payment_type AS ENUM ('monthly_rent', 'daily_charge', 'deposit', 'advance', 'other');
CREATE TYPE registration_type AS ENUM ('new_tenant', 'existing_tenant_update', 'daily_guest');
CREATE TYPE registration_status AS ENUM ('pending', 'approved', 'rejected', 'cancelled');
CREATE TYPE bed_sharing_type AS ENUM ('single', 'double', 'triple', 'quad', 'custom');
CREATE TYPE document_type AS ENUM ('aadhaar', 'pan', 'passport', 'driving_license', 'photo', 'other');
CREATE TYPE workspace_member_role AS ENUM ('owner', 'admin', 'staff');
CREATE TYPE upload_status AS ENUM ('pending', 'uploading', 'completed', 'failed');

-- =============================================================================
-- PROFILES (extends Supabase auth.users)
-- =============================================================================

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  phone TEXT,
  role user_role NOT NULL DEFAULT 'staff',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for role-based queries
CREATE INDEX idx_profiles_role ON profiles(role);

-- =============================================================================
-- PG WORKSPACES (Multi-tenant isolation)
-- =============================================================================

CREATE TABLE pg_workspaces (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  address TEXT,
  city TEXT,
  state TEXT,
  pincode TEXT,
  phone TEXT,
  email TEXT,
  gst_number TEXT,
  logo_url TEXT,
  qr_code_data TEXT,
  qr_code_image_url TEXT,
  google_drive_folder_id TEXT,
  google_drive_connected BOOLEAN NOT NULL DEFAULT FALSE,
  google_access_token TEXT,
  google_refresh_token TEXT,
  google_token_expires_at TIMESTAMPTZ,
  settings JSONB NOT NULL DEFAULT '{
    "require_aadhaar": false,
    "allow_daily_guests": true,
    "auto_checkout_time": "11:00",
    "data_retention_days": 30,
    "rent_due_day": 1,
    "late_fee_amount": 500,
    "late_fee_grace_days": 5,
    "currency": "INR",
    "timezone": "Asia/Kolkata",
    "notification_email": null,
    "whatsapp_number": null
  }'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_pg_workspaces_owner ON pg_workspaces(owner_id);
CREATE INDEX idx_pg_workspaces_slug ON pg_workspaces(slug);
CREATE INDEX idx_pg_workspaces_active ON pg_workspaces(is_active);

-- =============================================================================
-- PG WORKSPACE MEMBERS (Staff with permissions)
-- =============================================================================

CREATE TABLE pg_workspace_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID NOT NULL REFERENCES pg_workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role workspace_member_role NOT NULL DEFAULT 'staff',
  permissions JSONB NOT NULL DEFAULT '{
    "can_manage_tenants": false,
    "can_manage_rooms": false,
    "can_manage_payments": false,
    "can_manage_daily_guests": false,
    "can_view_reports": false,
    "can_manage_staff": false,
    "can_manage_settings": false,
    "can_access_google_drive": false,
    "can_manage_qr": false
  }'::jsonb,
  invited_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  joined_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(workspace_id, user_id)
);

CREATE INDEX idx_pg_workspace_members_workspace ON pg_workspace_members(workspace_id);
CREATE INDEX idx_pg_workspace_members_user ON pg_workspace_members(user_id);
CREATE INDEX idx_pg_workspace_members_active ON pg_workspace_members(is_active);

-- =============================================================================
-- BUILDINGS
-- =============================================================================

CREATE TABLE buildings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID NOT NULL REFERENCES pg_workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  description TEXT,
  floors_count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(workspace_id, code)
);

CREATE INDEX idx_buildings_workspace ON buildings(workspace_id);

-- =============================================================================
-- FLOORS
-- =============================================================================

CREATE TABLE floors (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES pg_workspaces(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  name TEXT,
  rooms_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(building_id, number)
);

CREATE INDEX idx_floors_building ON floors(building_id);
CREATE INDEX idx_floors_workspace ON floors(workspace_id);

-- =============================================================================
-- ROOMS
-- =============================================================================

CREATE TABLE rooms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  floor_id UUID NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES pg_workspaces(id) ON DELETE CASCADE,
  number TEXT NOT NULL,
  name TEXT,
  sharing_type bed_sharing_type NOT NULL DEFAULT 'double',
  custom_beds_count INTEGER,
  monthly_rent NUMERIC(10,2) NOT NULL DEFAULT 0,
  daily_rate NUMERIC(10,2) NOT NULL DEFAULT 0,
  deposit_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  description TEXT,
  amenities TEXT[] DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(floor_id, number)
);

CREATE INDEX idx_rooms_workspace ON rooms(workspace_id);
CREATE INDEX idx_rooms_floor ON rooms(floor_id);
CREATE INDEX idx_rooms_building ON rooms(building_id);
CREATE INDEX idx_rooms_active ON rooms(is_active);

-- =============================================================================
-- BEDS
-- =============================================================================

CREATE TABLE beds (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES pg_workspaces(id) ON DELETE CASCADE,
  number TEXT NOT NULL,
  label TEXT,
  is_occupied BOOLEAN NOT NULL DEFAULT FALSE,
  current_tenant_id UUID,
  current_guest_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(room_id, number)
);

CREATE INDEX idx_beds_room ON beds(room_id);
CREATE INDEX idx_beds_workspace ON beds(workspace_id);
CREATE INDEX idx_beds_occupied ON beds(is_occupied);
CREATE INDEX idx_beds_tenant ON beds(current_tenant_id);
CREATE INDEX idx_beds_guest ON beds(current_guest_id);

-- =============================================================================
-- MONTHLY TENANTS
-- =============================================================================

CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID NOT NULL REFERENCES pg_workspaces(id) ON DELETE CASCADE,
  registration_id UUID,
  tenant_number TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  permanent_address TEXT,
  emergency_contact_name TEXT,
  emergency_contact_phone TEXT,
  emergency_contact_relation TEXT,
  aadhaar_number TEXT, -- Encrypted in application layer
  aadhaar_masked TEXT, -- Last 4 digits only
  aadhaar_consent BOOLEAN NOT NULL DEFAULT FALSE,
  aadhaar_verified BOOLEAN NOT NULL DEFAULT FALSE,
  photo_url TEXT,
  photo_drive_file_id TEXT,
  joining_date DATE NOT NULL,
  checkout_date DATE,
  room_id UUID REFERENCES rooms(id) ON DELETE SET NULL,
  bed_id UUID REFERENCES beds(id) ON DELETE SET NULL,
  monthly_rent NUMERIC(10,2) NOT NULL DEFAULT 0,
  deposit_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  advance_paid NUMERIC(10,2) NOT NULL DEFAULT 0,
  rent_due_day INTEGER NOT NULL DEFAULT 1,
  status tenant_status NOT NULL DEFAULT 'pending_approval',
  is_historical BOOLEAN NOT NULL DEFAULT FALSE,
  historical_join_date DATE,
  notes TEXT,
  created_by UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tenants_workspace ON tenants(workspace_id);
CREATE INDEX idx_tenants_phone ON tenants(phone);
CREATE INDEX idx_tenants_status ON tenants(status);
CREATE INDEX idx_tenants_room ON tenants(room_id);
CREATE INDEX idx_tenants_bed ON tenants(bed_id);
CREATE INDEX idx_tenants_joining ON tenants(joining_date);
CREATE INDEX idx_tenants_tenant_number ON tenants(tenant_number);

-- =============================================================================
-- DAILY GUESTS
-- =============================================================================

CREATE TABLE daily_guests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID NOT NULL REFERENCES pg_workspaces(id) ON DELETE CASCADE,
  registration_id UUID,
  guest_number TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  address TEXT,
  id_document_type document_type,
  id_document_number TEXT, -- Masked
  id_document_drive_file_id TEXT,
  photo_url TEXT,
  photo_drive_file_id TEXT,
  checkin_date DATE NOT NULL,
  checkin_time TIME NOT NULL,
  checkout_date DATE,
  checkout_time TIME,
  expected_checkout_date DATE NOT NULL,
  expected_checkout_time TIME NOT NULL,
  room_id UUID REFERENCES rooms(id) ON DELETE SET NULL,
  bed_id UUID REFERENCES beds(id) ON DELETE SET NULL,
  daily_rate NUMERIC(10,2) NOT NULL DEFAULT 0,
  total_days INTEGER NOT NULL DEFAULT 1,
  total_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  advance_paid NUMERIC(10,2) NOT NULL DEFAULT 0,
  remaining_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  payment_status payment_status NOT NULL DEFAULT 'pending',
  status guest_status NOT NULL DEFAULT 'checked_in',
  auto_checkout_scheduled BOOLEAN NOT NULL DEFAULT FALSE,
  cleanup_scheduled BOOLEAN NOT NULL DEFAULT FALSE,
  data_cleaned_up BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_daily_guests_workspace ON daily_guests(workspace_id);
CREATE INDEX idx_daily_guests_phone ON daily_guests(phone);
CREATE INDEX idx_daily_guests_status ON daily_guests(status);
CREATE INDEX idx_daily_guests_checkin ON daily_guests(checkin_date);
CREATE INDEX idx_daily_guests_checkout ON daily_guests(checkout_date);
CREATE INDEX idx_daily_guests_expected_checkout ON daily_guests(expected_checkout_date, expected_checkout_time);
CREATE INDEX idx_daily_guests_room ON daily_guests(room_id);
CREATE INDEX idx_daily_guests_bed ON daily_guests(bed_id);
CREATE INDEX idx_daily_guests_guest_number ON daily_guests(guest_number);

-- =============================================================================
-- PAYMENTS
-- =============================================================================

CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID NOT NULL REFERENCES pg_workspaces(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES tenants(id) ON DELETE SET NULL,
  guest_id UUID REFERENCES daily_guests(id) ON DELETE SET NULL,
  payment_number TEXT NOT NULL,
  type payment_type NOT NULL,
  amount NUMERIC(10,2) NOT NULL,
  status payment_status NOT NULL DEFAULT 'pending',
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_method TEXT,
  transaction_id TEXT,
  reference TEXT,
  notes TEXT,
  receipt_url TEXT,
  receipt_drive_file_id TEXT,
  received_by UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (tenant_id IS NOT NULL OR guest_id IS NOT NULL)
);

CREATE INDEX idx_payments_workspace ON payments(workspace_id);
CREATE INDEX idx_payments_tenant ON payments(tenant_id);
CREATE INDEX idx_payments_guest ON payments(guest_id);
CREATE INDEX idx_payments_date ON payments(payment_date);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_type ON payments(type);
CREATE INDEX idx_payments_number ON payments(payment_number);

-- =============================================================================
-- REGISTRATION REQUESTS (QR code submissions)
-- =============================================================================

CREATE TABLE registration_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID NOT NULL REFERENCES pg_workspaces(id) ON DELETE CASCADE,
  type registration_type NOT NULL,
  status registration_status NOT NULL DEFAULT 'pending',
  form_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  submitted_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_notes TEXT,
  allocated_room_id UUID REFERENCES rooms(id) ON DELETE SET NULL,
  allocated_bed_id UUID REFERENCES beds(id) ON DELETE SET NULL,
  created_tenant_id UUID REFERENCES tenants(id) ON DELETE SET NULL,
  created_guest_id UUID REFERENCES daily_guests(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_registration_requests_workspace ON registration_requests(workspace_id);
CREATE INDEX idx_registration_requests_status ON registration_requests(status);
CREATE INDEX idx_registration_requests_type ON registration_requests(type);
CREATE INDEX idx_registration_requests_created ON registration_requests(created_at);

-- =============================================================================
-- GOOGLE DRIVE FILES METADATA
-- =============================================================================

CREATE TABLE google_drive_files (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID NOT NULL REFERENCES pg_workspaces(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('tenant', 'guest', 'registration', 'payment', 'workspace')),
  entity_id UUID NOT NULL,
  drive_file_id TEXT NOT NULL,
  drive_folder_id TEXT,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  document_type document_type,
  is_private BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_google_drive_files_workspace ON google_drive_files(workspace_id);
CREATE INDEX idx_google_drive_files_entity ON google_drive_files(entity_type, entity_id);
CREATE INDEX idx_google_drive_files_drive_id ON google_drive_files(drive_file_id);

-- =============================================================================
-- AUDIT LOGS
-- =============================================================================

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID REFERENCES pg_workspaces(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  old_data JSONB,
  new_data JSONB,
  ip_address INET,
  user_agent TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_workspace ON audit_logs(workspace_id);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at);

-- =============================================================================
-- CLEANUP LOGS (for daily guest auto-expiry)
-- =============================================================================

CREATE TABLE cleanup_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID NOT NULL REFERENCES pg_workspaces(id) ON DELETE CASCADE,
  guest_id UUID NOT NULL REFERENCES daily_guests(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('auto_checkout', 'data_cleanup', 'both')),
  status TEXT NOT NULL CHECK (status IN ('success', 'failed', 'partial')),
  details JSONB,
  error_message TEXT,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX idx_cleanup_logs_workspace ON cleanup_logs(workspace_id);
CREATE INDEX idx_cleanup_logs_guest ON cleanup_logs(guest_id);
CREATE INDEX idx_cleanup_logs_executed ON cleanup_logs(executed_at);