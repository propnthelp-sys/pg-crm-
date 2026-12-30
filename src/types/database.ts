/**
 * Database types for PG-CRM
 * Generated from Supabase schema - update after migrations
 */

export type UserRole = 'super_admin' | 'pg_owner' | 'staff';
export type TenantStatus = 'active' | 'inactive' | 'checked_out' | 'pending_approval';
export type GuestStatus = 'checked_in' | 'checked_out' | 'expired' | 'cancelled';
export type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded' | 'partial';
export type PaymentType = 'monthly_rent' | 'daily_charge' | 'deposit' | 'advance' | 'other';
export type RegistrationType = 'new_tenant' | 'existing_tenant_update' | 'daily_guest';
export type RegistrationStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type BedSharingType = 'single' | 'double' | 'triple' | 'quad' | 'custom';
export type DocumentType = 'aadhaar' | 'pan' | 'passport' | 'driving_license' | 'photo' | 'other';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface PGWorkspace {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  phone: string | null;
  email: string | null;
  gst_number: string | null;
  logo_url: string | null;
  qr_code_data: string | null;
  qr_code_image_url: string | null;
  google_drive_folder_id: string | null;
  google_drive_connected: boolean;
  google_access_token: string | null;
  google_refresh_token: string | null;
  google_token_expires_at: string | null;
  settings: PGSettings;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PGSettings {
  require_aadhaar: boolean;
  allow_daily_guests: boolean;
  auto_checkout_time: string; // HH:mm format in Asia/Kolkata
  data_retention_days: number;
  rent_due_day: number; // Day of month
  late_fee_amount: number;
  late_fee_grace_days: number;
  currency: string;
  timezone: string;
  notification_email: string | null;
  whatsapp_number: string | null;
}

export interface PGWorkspaceMember {
  id: string;
  workspace_id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'staff';
  permissions: StaffPermissions;
  invited_by: string | null;
  invited_at: string;
  joined_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StaffPermissions {
  can_manage_tenants: boolean;
  can_manage_rooms: boolean;
  can_manage_payments: boolean;
  can_manage_daily_guests: boolean;
  can_view_reports: boolean;
  can_manage_staff: boolean;
  can_manage_settings: boolean;
  can_access_google_drive: boolean;
  can_manage_qr: boolean;
}

export interface Building {
  id: string;
  workspace_id: string;
  name: string;
  code: string;
  description: string | null;
  floors_count: number;
  created_at: string;
  updated_at: string;
}

export interface Floor {
  id: string;
  building_id: string;
  workspace_id: string;
  number: number;
  name: string | null;
  rooms_count: number;
  created_at: string;
  updated_at: string;
}

export interface Room {
  id: string;
  floor_id: string;
  building_id: string;
  workspace_id: string;
  number: string;
  name: string | null;
  sharing_type: BedSharingType;
  custom_beds_count: number | null;
  monthly_rent: number;
  daily_rate: number;
  deposit_amount: number;
  description: string | null;
  amenities: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Bed {
  id: string;
  room_id: string;
  workspace_id: string;
  number: string;
  label: string | null;
  is_occupied: boolean;
  current_tenant_id: string | null;
  current_guest_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Tenant {
  id: string;
  workspace_id: string;
  registration_id: string | null;
  tenant_number: string;
  full_name: string;
  phone: string;
  email: string | null;
  permanent_address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  emergency_contact_relation: string | null;
  aadhaar_number: string | null; // Masked or encrypted
  aadhaar_masked: string | null;
  aadhaar_consent: boolean;
  aadhaar_verified: boolean;
  photo_url: string | null;
  photo_drive_file_id: string | null;
  joining_date: string;
  checkout_date: string | null;
  room_id: string | null;
  bed_id: string | null;
  monthly_rent: number;
  deposit_amount: number;
  advance_paid: number;
  rent_due_day: number;
  status: TenantStatus;
  is_historical: boolean;
  historical_join_date: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface DailyGuest {
  id: string;
  workspace_id: string;
  registration_id: string | null;
  guest_number: string;
  full_name: string;
  phone: string;
  email: string | null;
  address: string | null;
  id_document_type: DocumentType | null;
  id_document_number: string | null; // Masked
  id_document_drive_file_id: string | null;
  photo_url: string | null;
  photo_drive_file_id: string | null,
  checkin_date: string;
  checkin_time: string;
  checkout_date: string | null;
  checkout_time: string | null;
  expected_checkout_date: string;
  expected_checkout_time: string;
  room_id: string | null;
  bed_id: string | null;
  daily_rate: number;
  total_days: number;
  total_amount: number;
  advance_paid: number;
  remaining_amount: number;
  payment_status: PaymentStatus;
  status: GuestStatus;
  auto_checkout_scheduled: boolean;
  cleanup_scheduled: boolean;
  data_cleaned_up: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  workspace_id: string;
  tenant_id: string | null;
  guest_id: string | null;
  payment_number: string;
  type: PaymentType;
  amount: number;
  status: PaymentStatus;
  payment_date: string;
  payment_method: string | null;
  transaction_id: string | null;
  reference: string | null;
  notes: string | null;
  receipt_url: string | null;
  receipt_drive_file_id: string | null;
  received_by: string;
  created_at: string;
  updated_at: string;
}

export interface RegistrationRequest {
  id: string;
  workspace_id: string;
  type: RegistrationType;
  status: RegistrationStatus;
  form_data: Record<string, unknown>;
  documents: RegistrationDocument[];
  submitted_by: string | null; // null for public QR submissions
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  allocated_room_id: string | null;
  allocated_bed_id: string | null;
  created_tenant_id: string | null;
  created_guest_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface RegistrationDocument {
  id: string;
  registration_id: string;
  type: DocumentType;
  file_name: string;
  file_size: number;
  mime_type: string;
  drive_file_id: string | null;
  drive_folder_id: string | null;
  upload_status: 'pending' | 'uploading' | 'completed' | 'failed';
  error_message: string | null;
  created_at: string;
}

export interface GoogleDriveFile {
  id: string;
  workspace_id: string;
  entity_type: 'tenant' | 'guest' | 'registration' | 'payment' | 'workspace';
  entity_id: string;
  drive_file_id: string;
  drive_folder_id: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  document_type: DocumentType | null;
  is_private: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  workspace_id: string | null;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface CleanupLog {
  id: string;
  workspace_id: string;
  guest_id: string;
  action: 'auto_checkout' | 'data_cleanup' | 'both';
  status: 'success' | 'failed' | 'partial';
  details: Record<string, unknown> | null;
  error_message: string | null;
  executed_at: string;
  completed_at: string | null;
}