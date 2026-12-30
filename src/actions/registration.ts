'use server';

import { createServerSupabaseClient, createAdminClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

// =============================================================================
// Validation Schemas
// =============================================================================

const registrationSchema = z.object({
  workspace_id: z.string().uuid(),
  type: z.enum(['new_tenant', 'existing_tenant_update', 'daily_guest']),
  form_data: z.record(z.unknown()),
  documents: z.array(z.object({
    type: z.enum(['aadhaar', 'pan', 'passport', 'driving_license', 'photo', 'other']),
    file_name: z.string(),
    file_size: z.number(),
    mime_type: z.string(),
  })).default([]),
});

const reviewSchema = z.object({
  registration_id: z.string().uuid(),
  action: z.enum(['approve', 'reject']),
  review_notes: z.string().max(1000).optional(),
  allocated_room_id: z.string().uuid().optional(),
  allocated_bed_id: z.string().uuid().optional(),
});

// =============================================================================
// Helper
// =============================================================================

async function requireRegistrationPermission(action: 'read' | 'write' | 'review'): Promise<string> {
  const supabase = createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Unauthorized');

  const { data: member } = await supabase
    .from('pg_workspace_members')
    .select('workspace_id, role, permissions')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .single();

  if (!member) throw new Error('No workspace access');

  const hasPermission = member.role === 'owner' || 
    (action === 'read' && (member.permissions?.can_manage_tenants || member.permissions?.can_manage_daily_guests)) ||
    (action === 'write' && (member.permissions?.can_manage_tenants || member.permissions?.can_manage_daily_guests)) ||
    (action === 'review' && member.permissions?.can_manage_tenants);

  if (!hasPermission) throw new Error('Permission denied');

  return member.workspace_id;
}

// =============================================================================
// Public Registration (QR Code)
// =============================================================================

export async function submitRegistration(formData: FormData) {
  const supabase = createAdminClient(); // Use admin for public submissions

  const workspaceSlug = formData.get('workspace_slug') as string;
  if (!workspaceSlug) return { error: 'Workspace not found' };

  // Get workspace by slug
  const { data: workspace } = await supabase
    .from('pg_workspaces')
    .select('id, settings')
    .eq('slug', workspaceSlug)
    .eq('is_active', true)
    .single();

  if (!workspace) return { error: 'Workspace not found' };

  const type = formData.get('type') as 'new_tenant' | 'existing_tenant_update' | 'daily_guest';
  if (!type) return { error: 'Registration type required' };

  // Parse form data
  const formDataObj: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (key !== 'workspace_slug' && key !== 'type' && !key.startsWith('document_')) {
      formDataObj[key] = value;
    }
  }

  // Parse documents
  const documents: Array<{ type: string; file_name: string; file_size: number; mime_type: string }> = [];
  for (const [key, value] of formData.entries()) {
    if (key.startsWith('document_') && value instanceof File) {
      const docType = key.replace('document_', '');
      documents.push({
        type: docType,
        file_name: value.name,
        file_size: value.size,
        mime_type: value.type,
      });
    }
  }

  const validated = registrationSchema.safeParse({
    workspace_id: workspace.id,
    type,
    form_data: formDataObj,
    documents,
  });

  if (!validated.success) return { error: validated.error.errors[0].message };

  // Check for duplicate pending registration for same phone
  const phone = formDataObj.phone as string;
  if (phone) {
    const { data: existing } = await supabase
      .from('registration_requests')
      .select('id')
      .eq('workspace_id', workspace.id)
      .eq('status', 'pending')
      .contains('form_data', { phone })
      .single();

    if (existing) {
      return { error: 'A registration request for this phone number is already pending' };
    }
  }

  // Create registration request
  const { data: registration, error } = await supabase
    .from('registration_requests')
    .insert({
      workspace_id: workspace.id,
      type,
      form_data: validated.data.form_data,
      documents: validated.data.documents,
      status: 'pending',
    })
    .select()
    .single();

  if (error) return { error: error.message };

  return { success: true, registrationId: registration.id };
}

// =============================================================================
// Admin Registration Management
// =============================================================================

export async function getRegistrations(params?: {
  status?: string;
  type?: string;
  page?: number;
  limit?: number;
}) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireRegistrationPermission('read');

  let query = supabase
    .from('registration_requests')
    .select(`
      *,
      allocated_room:allocated_room_id (id, number),
      allocated_bed:allocated_bed_id (id, number),
      reviewer:reviewed_by (full_name)
    `)
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (params?.status && params.status !== 'all') {
    query = query.eq('status', params.status);
  }
  if (params?.type && params.type !== 'all') {
    query = query.eq('type', params.type);
  }

  const page = params?.page || 1;
  const limit = params?.limit || 20;
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  query = query.range(from, to);

  const { data, error, count } = await query;

  if (error) return { error: error.message };
  return { registrations: data, total: count || 0, page, limit };
}

export async function reviewRegistration(formData: FormData) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireRegistrationPermission('review');

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized' };

  const rawData = {
    registration_id: formData.get('registration_id') as string,
    action: formData.get('action') as 'approve' | 'reject',
    review_notes: formData.get('review_notes') as string || undefined,
    allocated_room_id: formData.get('allocated_room_id') as string || undefined,
    allocated_bed_id: formData.get('allocated_bed_id') as string || undefined,
  };

  const validated = reviewSchema.safeParse(rawData);
  if (!validated.success) return { error: validated.error.errors[0].message };

  const { registration_id, action, review_notes, allocated_room_id, allocated_bed_id } = validated.data;

  // Get registration
  const { data: registration, error: regError } = await supabase
    .from('registration_requests')
    .select('*')
    .eq('id', registration_id)
    .eq('workspace_id', workspaceId)
    .single();

  if (regError || !registration) return { error: 'Registration not found' };
  if (registration.status !== 'pending') return { error: 'Registration already processed' };

  if (action === 'reject') {
    const { error } = await supabase
      .from('registration_requests')
      .update({
        status: 'rejected',
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        review_notes,
      })
      .eq('id', registration_id);

    if (error) return { error: error.message };

    revalidatePath('/dashboard/registrations');
    return { success: true };
  }

  // Approve - create tenant or guest
  if (registration.type === 'new_tenant') {
    return await approveNewTenant(supabase, workspaceId, registration, user.id, {
      allocated_room_id,
      allocated_bed_id,
      review_notes,
    });
  } else if (registration.type === 'daily_guest') {
    return await approveDailyGuest(supabase, workspaceId, registration, user.id, {
      allocated_room_id,
      allocated_bed_id,
      review_notes,
    });
  } else if (registration.type === 'existing_tenant_update') {
    return await approveExistingTenantUpdate(supabase, workspaceId, registration, user.id, review_notes);
  }

  return { error: 'Unknown registration type' };
}

async function approveNewTenant(
  supabase: any,
  workspaceId: string,
  registration: any,
  reviewerId: string,
  options: { allocated_room_id?: string; allocated_bed_id?: string; review_notes?: string }
) {
  const formData = registration.form_data;

  // Validate required fields
  if (!formData.full_name || !formData.phone || !formData.joining_date) {
    return { error: 'Missing required fields: name, phone, joining date' };
  }

  // Check for duplicate phone
  const { data: existing } = await supabase
    .from('tenants')
    .select('id')
    .eq('workspace_id', workspaceId)
    .eq('phone', formData.phone)
    .single();

  if (existing) {
    return { error: 'A tenant with this phone number already exists' };
  }

  // Validate bed if provided
  if (options.allocated_bed_id) {
    const { data: bed } = await supabase
      .from('beds')
      .select('id, is_occupied, room_id')
      .eq('id', options.allocated_bed_id)
      .eq('workspace_id', workspaceId)
      .single();

    if (!bed) return { error: 'Allocated bed not found' };
    if (bed.is_occupied) return { error: 'Allocated bed is already occupied' };
    if (options.allocated_room_id && bed.room_id !== options.allocated_room_id) {
      return { error: 'Bed does not belong to allocated room' };
    }
  }

  // Generate tenant number
  const { data: maxTenant } = await supabase
    .from('tenants')
    .select('tenant_number')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  let nextNum = 1;
  if (maxTenant?.tenant_number) {
    const match = maxTenant.tenant_number.match(/TN-(\d+)/);
    if (match) nextNum = parseInt(match[1]) + 1;
  }
  const tenant_number = `TN-${String(nextNum).padStart(6, '0')}`;

  // Create tenant
  const { data: tenant, error: tenantError } = await supabase
    .from('tenants')
    .insert({
      workspace_id: workspaceId,
      registration_id: registration.id,
      tenant_number,
      full_name: formData.full_name,
      phone: formData.phone,
      email: formData.email || null,
      permanent_address: formData.permanent_address || null,
      emergency_contact_name: formData.emergency_contact_name || null,
      emergency_contact_phone: formData.emergency_contact_phone || null,
      emergency_contact_relation: formData.emergency_contact_relation || null,
      aadhaar_number: formData.aadhaar_number || null,
      aadhaar_masked: formData.aadhaar_number ? `****${formData.aadhaar_number.slice(-4)}` : null,
      aadhaar_consent: formData.aadhaar_consent || false,
      aadhaar_verified: false,
      photo_url: formData.photo_url || null,
      photo_drive_file_id: formData.photo_drive_file_id || null,
      joining_date: formData.joining_date,
      room_id: options.allocated_room_id || null,
      bed_id: options.allocated_bed_id || null,
      monthly_rent: formData.monthly_rent || 0,
      deposit_amount: formData.deposit_amount || 0,
      advance_paid: formData.advance_paid || 0,
      rent_due_day: formData.rent_due_day || 1,
      status: options.allocated_bed_id ? 'active' : 'pending_approval',
      is_historical: false,
      notes: formData.notes || null,
      created_by: reviewerId,
    })
    .select()
    .single();

  if (tenantError) return { error: tenantError.message };

  // Update bed occupancy
  if (options.allocated_bed_id) {
    await supabase
      .from('beds')
      .update({ is_occupied: true, current_tenant_id: tenant.id })
      .eq('id', options.allocated_bed_id);
  }

  // Update registration
  await supabase
    .from('registration_requests')
    .update({
      status: 'approved',
      reviewed_by: reviewerId,
      reviewed_at: new Date().toISOString(),
      review_notes: options.review_notes,
      allocated_room_id: options.allocated_room_id || null,
      allocated_bed_id: options.allocated_bed_id || null,
      created_tenant_id: tenant.id,
    })
    .eq('id', registration.id);

  revalidatePath('/dashboard/tenants');
  revalidatePath('/dashboard/registrations');
  return { success: true, tenantId: tenant.id };
}

async function approveDailyGuest(
  supabase: any,
  workspaceId: string,
  registration: any,
  reviewerId: string,
  options: { allocated_room_id?: string; allocated_bed_id?: string; review_notes?: string }
) {
  const formData = registration.form_data;

  if (!formData.full_name || !formData.phone || !formData.checkin_date || !formData.checkin_time || 
      !formData.expected_checkout_date || !formData.expected_checkout_time || !formData.daily_rate) {
    return { error: 'Missing required fields for daily guest' };
  }

  // Validate bed
  if (options.allocated_bed_id) {
    const { data: bed } = await supabase
      .from('beds')
      .select('id, is_occupied, room_id')
      .eq('id', options.allocated_bed_id)
      .eq('workspace_id', workspaceId)
      .single();

    if (!bed) return { error: 'Allocated bed not found' };
    if (bed.is_occupied) return { error: 'Allocated bed is already occupied' };
  }

  // Calculate total days
  const checkin = new Date(formData.checkin_date);
  const checkout = new Date(formData.expected_checkout_date);
  const totalDays = Math.max(1, Math.ceil((checkout.getTime() - checkin.getTime()) / (1000 * 60 * 60 * 24)));
  const totalAmount = totalDays * (formData.daily_rate || 0);

  // Generate guest number
  const { data: maxGuest } = await supabase
    .from('daily_guests')
    .select('guest_number')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  let nextNum = 1;
  if (maxGuest?.guest_number) {
    const match = maxGuest.guest_number.match(/DG-(\d+)/);
    if (match) nextNum = parseInt(match[1]) + 1;
  }
  const guest_number = `DG-${String(nextNum).padStart(6, '0')}`;

  // Create guest
  const { data: guest, error: guestError } = await supabase
    .from('daily_guests')
    .insert({
      workspace_id: workspaceId,
      registration_id: registration.id,
      guest_number,
      full_name: formData.full_name,
      phone: formData.phone,
      email: formData.email || null,
      address: formData.address || null,
      id_document_type: formData.id_document_type || null,
      id_document_number: formData.id_document_number || null,
      id_document_drive_file_id: formData.id_document_drive_file_id || null,
      photo_url: formData.photo_url || null,
      photo_drive_file_id: formData.photo_drive_file_id || null,
      checkin_date: formData.checkin_date,
      checkin_time: formData.checkin_time,
      expected_checkout_date: formData.expected_checkout_date,
      expected_checkout_time: formData.expected_checkout_time,
      room_id: options.allocated_room_id || null,
      bed_id: options.allocated_bed_id || null,
      daily_rate: formData.daily_rate,
      total_days: totalDays,
      total_amount: totalAmount,
      advance_paid: formData.advance_paid || 0,
      remaining_amount: totalAmount - (formData.advance_paid || 0),
      payment_status: (formData.advance_paid || 0) >= totalAmount ? 'completed' : 
                      (formData.advance_paid || 0) > 0 ? 'partial' : 'pending',
      status: options.allocated_bed_id ? 'checked_in' : 'pending_approval',
      auto_checkout_scheduled: true,
      cleanup_scheduled: true,
      created_by: reviewerId,
    })
    .select()
    .single();

  if (guestError) return { error: guestError.message };

  // Update bed
  if (options.allocated_bed_id) {
    await supabase
      .from('beds')
      .update({ is_occupied: true, current_guest_id: guest.id })
      .eq('id', options.allocated_bed_id);
  }

  // Update registration
  await supabase
    .from('registration_requests')
    .update({
      status: 'approved',
      reviewed_by: reviewerId,
      reviewed_at: new Date().toISOString(),
      review_notes: options.review_notes,
      allocated_room_id: options.allocated_room_id || null,
      allocated_bed_id: options.allocated_bed_id || null,
      created_guest_id: guest.id,
    })
    .eq('id', registration.id);

  revalidatePath('/dashboard/daily-guests');
  revalidatePath('/dashboard/registrations');
  return { success: true, guestId: guest.id };
}

async function approveExistingTenantUpdate(
  supabase: any,
  workspaceId: string,
  registration: any,
  reviewerId: string,
  reviewNotes?: string
) {
  const formData = registration.form_data;

  // For existing tenant updates, we need to find the tenant by phone
  if (!formData.phone) return { error: 'Phone number required for existing tenant update' };

  const { data: tenant } = await supabase
    .from('tenants')
    .select('id')
    .eq('workspace_id', workspaceId)
    .eq('phone', formData.phone)
    .single();

  if (!tenant) return { error: 'No existing tenant found with this phone number' };

  // Update tenant with new data
  const updateData: Record<string, unknown> = {};
  if (formData.full_name) updateData.full_name = formData.full_name;
  if (formData.email) updateData.email = formData.email;
  if (formData.permanent_address) updateData.permanent_address = formData.permanent_address;
  if (formData.emergency_contact_name) updateData.emergency_contact_name = formData.emergency_contact_name;
  if (formData.emergency_contact_phone) updateData.emergency_contact_phone = formData.emergency_contact_phone;
  if (formData.emergency_contact_relation) updateData.emergency_contact_relation = formData.emergency_contact_relation;
  if (formData.photo_url) updateData.photo_url = formData.photo_url;
  if (formData.photo_drive_file_id) updateData.photo_drive_file_id = formData.photo_drive_file_id;
  if (formData.notes) updateData.notes = formData.notes;

  const { error } = await supabase
    .from('tenants')
    .update(updateData)
    .eq('id', tenant.id)
    .eq('workspace_id', workspaceId);

  if (error) return { error: error.message };

  // Update registration
  await supabase
    .from('registration_requests')
    .update({
      status: 'approved',
      reviewed_by: reviewerId,
      reviewed_at: new Date().toISOString(),
      review_notes: reviewNotes,
      created_tenant_id: tenant.id,
    })
    .eq('id', registration.id);

  revalidatePath('/dashboard/tenants');
  revalidatePath('/dashboard/registrations');
  return { success: true, tenantId: tenant.id };
}

export async function getAvailableRoomsAndBeds() {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireRegistrationPermission('review');

  // Get rooms with available beds
  const { data: rooms } = await supabase
    .from('rooms')
    .select(`
      id, number, sharing_type,
      floor:floor_id (id, number, building:building_id (id, name, code)),
      beds:beds (id, number, is_occupied)
    `)
    .eq('workspace_id', workspaceId)
    .eq('is_active', true)
    .order('number');

  const roomsWithAvailableBeds = rooms?.map(room => ({
    ...room,
    available_beds: room.beds?.filter((b: any) => !b.is_occupied) || [],
    occupied_count: room.beds?.filter((b: any) => b.is_occupied).length || 0,
    total_beds: room.beds?.length || 0,
  })).filter(r => r.available_beds.length > 0) || [];

  return { rooms: roomsWithAvailableBeds };
}