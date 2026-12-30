'use server';

import { createServerSupabaseClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

// =============================================================================
// Validation Schemas
// =============================================================================

const tenantSchema = z.object({
  full_name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  phone: z.string().min(10, 'Valid phone required').max(20),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  permanent_address: z.string().max(500).optional().or(z.literal('')),
  emergency_contact_name: z.string().max(100).optional().or(z.literal('')),
  emergency_contact_phone: z.string().max(20).optional().or(z.literal('')),
  emergency_contact_relation: z.string().max(50).optional().or(z.literal('')),
  aadhaar_number: z.string().optional().or(z.literal('')),
  aadhaar_consent: z.boolean().default(false),
  joining_date: z.string().refine(d => !isNaN(Date.parse(d)), 'Invalid date'),
  room_id: z.string().uuid().optional().nullable(),
  bed_id: z.string().uuid().optional().nullable(),
  monthly_rent: z.number().min(0, 'Rent cannot be negative'),
  deposit_amount: z.number().min(0).default(0),
  advance_paid: z.number().min(0).default(0),
  rent_due_day: z.number().int().min(1).max(28).default(1),
  notes: z.string().max(1000).optional().or(z.literal('')),
  is_historical: z.boolean().default(false),
  historical_join_date: z.string().optional().nullable(),
});

const tenantUpdateSchema = tenantSchema.partial().extend({
  id: z.string().uuid(),
  status: z.enum(['active', 'inactive', 'checked_out', 'pending_approval']).optional(),
});

// =============================================================================
// Helper Functions
// =============================================================================

async function requireTenantPermission(action: 'read' | 'write'): Promise<string> {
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
    (action === 'read' && (member.permissions?.can_manage_tenants || member.permissions?.can_manage_daily_guests || member.permissions?.can_view_reports)) ||
    (action === 'write' && member.permissions?.can_manage_tenants);

  if (!hasPermission) throw new Error('Permission denied');

  return member.workspace_id;
}

// =============================================================================
// Tenant Actions
// =============================================================================

export async function getTenants(params?: {
  search?: string;
  status?: string;
  room_id?: string;
  floor_id?: string;
  building_id?: string;
  page?: number;
  limit?: number;
}) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireTenantPermission('read');

  let query = supabase
    .from('tenants')
    .select(`
      *,
      room:room_id (id, number, floor_id, building_id),
      bed:bed_id (id, number),
      created_by_profile:profiles!created_by (full_name)
    `)
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (params?.search) {
    query = query.or(`full_name.ilike.%${params.search}%,phone.ilike.%${params.search}%,tenant_number.ilike.%${params.search}%`);
  }
  if (params?.status && params.status !== 'all') {
    query = query.eq('status', params.status);
  }
  if (params?.room_id) {
    query = query.eq('room_id', params.room_id);
  }
  if (params?.floor_id) {
    query = query.eq('room.floor_id', params.floor_id);
  }
  if (params?.building_id) {
    query = query.eq('room.building_id', params.building_id);
  }

  const page = params?.page || 1;
  const limit = params?.limit || 20;
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  query = query.range(from, to);

  const { data, error, count } = await query;

  if (error) return { error: error.message };

  return { tenants: data, total: count || 0, page, limit };
}

export async function getTenantById(id: string) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireTenantPermission('read');

  const { data, error } = await supabase
    .from('tenants')
    .select(`
      *,
      room:room_id (id, number, floor:floor_id (id, number, building:building_id (id, name, code))),
      bed:bed_id (id, number),
      created_by_profile:profiles!created_by (full_name, email),
      payments (id, payment_number, type, amount, status, payment_date, payment_method)
    `)
    .eq('id', id)
    .eq('workspace_id', workspaceId)
    .single();

  if (error) return { error: error.message };
  return { tenant: data };
}

export async function createTenant(formData: FormData) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireTenantPermission('write');

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized' };

  // Parse form data
  const rawData = {
    full_name: formData.get('full_name') as string,
    phone: formData.get('phone') as string,
    email: formData.get('email') as string || undefined,
    permanent_address: formData.get('permanent_address') as string || undefined,
    emergency_contact_name: formData.get('emergency_contact_name') as string || undefined,
    emergency_contact_phone: formData.get('emergency_contact_phone') as string || undefined,
    emergency_contact_relation: formData.get('emergency_contact_relation') as string || undefined,
    aadhaar_number: formData.get('aadhaar_number') as string || undefined,
    aadhaar_consent: formData.get('aadhaar_consent') === 'true',
    joining_date: formData.get('joining_date') as string,
    room_id: formData.get('room_id') as string || null,
    bed_id: formData.get('bed_id') as string || null,
    monthly_rent: parseFloat(formData.get('monthly_rent') as string) || 0,
    deposit_amount: parseFloat(formData.get('deposit_amount') as string) || 0,
    advance_paid: parseFloat(formData.get('advance_paid') as string) || 0,
    rent_due_day: parseInt(formData.get('rent_due_day') as string) || 1,
    notes: formData.get('notes') as string || undefined,
    is_historical: formData.get('is_historical') === 'true',
    historical_join_date: formData.get('historical_join_date') as string || null,
  };

  const validated = tenantSchema.safeParse(rawData);
  if (!validated.success) {
    return { error: validated.error.errors[0].message };
  }

  const data = validated.data;

  // Check for duplicate phone in same workspace
  const { data: existingTenant } = await supabase
    .from('tenants')
    .select('id')
    .eq('workspace_id', workspaceId)
    .eq('phone', data.phone)
    .single();

  if (existingTenant) {
    return { error: 'A tenant with this phone number already exists in this workspace' };
  }

  // Validate bed availability if provided
  if (data.bed_id) {
    const { data: bed } = await supabase
      .from('beds')
      .select('id, is_occupied, room_id')
      .eq('id', data.bed_id)
      .eq('workspace_id', workspaceId)
      .single();

    if (!bed) return { error: 'Bed not found' };
    if (bed.is_occupied) return { error: 'Bed is already occupied' };
    if (data.room_id && bed.room_id !== data.room_id) {
      return { error: 'Bed does not belong to selected room' };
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
  const { data: tenant, error } = await supabase
    .from('tenants')
    .insert({
      workspace_id: workspaceId,
      tenant_number,
      ...data,
      aadhaar_masked: data.aadhaar_number ? `****${data.aadhaar_number.slice(-4)}` : null,
      created_by: user.id,
    })
    .select()
    .single();

  if (error) return { error: error.message };

  // Update bed occupancy
  if (data.bed_id) {
    await supabase
      .from('beds')
      .update({ is_occupied: true, current_tenant_id: tenant.id })
      .eq('id', data.bed_id);
  }

  revalidatePath('/dashboard/tenants');
  return { success: true, tenant };
}

export async function updateTenant(formData: FormData) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireTenantPermission('write');

  const id = formData.get('id') as string;
  if (!id) return { error: 'Tenant ID required' };

  const rawData = {
    id,
    full_name: formData.get('full_name') as string,
    phone: formData.get('phone') as string,
    email: formData.get('email') as string || undefined,
    permanent_address: formData.get('permanent_address') as string || undefined,
    emergency_contact_name: formData.get('emergency_contact_name') as string || undefined,
    emergency_contact_phone: formData.get('emergency_contact_phone') as string || undefined,
    emergency_contact_relation: formData.get('emergency_contact_relation') as string || undefined,
    aadhaar_number: formData.get('aadhaar_number') as string || undefined,
    aadhaar_consent: formData.get('aadhaar_consent') === 'true',
    joining_date: formData.get('joining_date') as string,
    room_id: formData.get('room_id') as string || null,
    bed_id: formData.get('bed_id') as string || null,
    monthly_rent: parseFloat(formData.get('monthly_rent') as string) || 0,
    deposit_amount: parseFloat(formData.get('deposit_amount') as string) || 0,
    advance_paid: parseFloat(formData.get('advance_paid') as string) || 0,
    rent_due_day: parseInt(formData.get('rent_due_day') as string) || 1,
    status: formData.get('status') as string || undefined,
    notes: formData.get('notes') as string || undefined,
    is_historical: formData.get('is_historical') === 'true',
    historical_join_date: formData.get('historical_join_date') as string || null,
  };

  const validated = tenantUpdateSchema.safeParse(rawData);
  if (!validated.success) {
    return { error: validated.error.errors[0].message };
  }

  const data = validated.data;

  // Check for duplicate phone (excluding current tenant)
  if (data.phone) {
    const { data: existingTenant } = await supabase
      .from('tenants')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('phone', data.phone)
      .neq('id', id)
      .single();

    if (existingTenant) {
      return { error: 'A tenant with this phone number already exists' };
    }
  }

  // Get current tenant for bed change detection
  const { data: currentTenant } = await supabase
    .from('tenants')
    .select('bed_id, room_id')
    .eq('id', id)
    .eq('workspace_id', workspaceId)
    .single();

  if (!currentTenant) return { error: 'Tenant not found' };

  // Validate new bed availability
  if (data.bed_id && data.bed_id !== currentTenant.bed_id) {
    const { data: bed } = await supabase
      .from('beds')
      .select('id, is_occupied, room_id')
      .eq('id', data.bed_id)
      .eq('workspace_id', workspaceId)
      .single();

    if (!bed) return { error: 'Bed not found' };
    if (bed.is_occupied) return { error: 'Bed is already occupied' };
    if (data.room_id && bed.room_id !== data.room_id) {
      return { error: 'Bed does not belong to selected room' };
    }
  }

  // Prepare update data
  const updateData: Record<string, unknown> = { ...data };
  delete updateData.id;
  if (data.aadhaar_number) {
    updateData.aadhaar_masked = `****${data.aadhaar_number.slice(-4)}`;
  }

  const { error } = await supabase
    .from('tenants')
    .update(updateData)
    .eq('id', id)
    .eq('workspace_id', workspaceId);

  if (error) return { error: error.message };

  // Handle bed changes
  if (data.bed_id !== currentTenant.bed_id) {
    // Release old bed
    if (currentTenant.bed_id) {
      await supabase
        .from('beds')
        .update({ is_occupied: false, current_tenant_id: null })
        .eq('id', currentTenant.bed_id);
    }
    // Occupy new bed
    if (data.bed_id) {
      await supabase
        .from('beds')
        .update({ is_occupied: true, current_tenant_id: id })
        .eq('id', data.bed_id);
    }
  }

  revalidatePath('/dashboard/tenants');
  revalidatePath(`/dashboard/tenants/${id}`);
  return { success: true };
}

export async function deleteTenant(id: string) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireTenantPermission('write');

  // Check if tenant has payments
  const { data: payments } = await supabase
    .from('payments')
    .select('id')
    .eq('tenant_id', id)
    .limit(1);

  if (payments && payments.length > 0) {
    // Soft delete - mark as checked_out
    const { error } = await supabase
      .from('tenants')
      .update({ status: 'checked_out', checkout_date: new Date().toISOString().split('T')[0] })
      .eq('id', id)
      .eq('workspace_id', workspaceId);

    if (error) return { error: error.message };
  } else {
    // Hard delete if no payments
    const { error } = await supabase
      .from('tenants')
      .delete()
      .eq('id', id)
      .eq('workspace_id', workspaceId);

    if (error) return { error: error.message };
  }

  // Release bed
  await supabase
    .from('beds')
    .update({ is_occupied: false, current_tenant_id: null })
    .eq('current_tenant_id', id);

  revalidatePath('/dashboard/tenants');
  return { success: true };
}

export async function transferTenant(tenantId: string, newBedId: string) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireTenantPermission('write');

  // Validate new bed
  const { data: newBed } = await supabase
    .from('beds')
    .select('id, is_occupied, room_id')
    .eq('id', newBedId)
    .eq('workspace_id', workspaceId)
    .single();

  if (!newBed) return { error: 'Bed not found' };
  if (newBed.is_occupied) return { error: 'Bed is already occupied' };

  // Get current tenant
  const { data: tenant } = await supabase
    .from('tenants')
    .select('bed_id, room_id')
    .eq('id', tenantId)
    .eq('workspace_id', workspaceId)
    .single();

  if (!tenant) return { error: 'Tenant not found' };

  // Update tenant
  const { error } = await supabase
    .from('tenants')
    .update({ bed_id: newBedId, room_id: newBed.room_id })
    .eq('id', tenantId)
    .eq('workspace_id', workspaceId);

  if (error) return { error: error.message };

  // Update bed occupancy
  if (tenant.bed_id) {
    await supabase
      .from('beds')
      .update({ is_occupied: false, current_tenant_id: null })
      .eq('id', tenant.bed_id);
  }

  await supabase
    .from('beds')
    .update({ is_occupied: true, current_tenant_id: tenantId })
    .eq('id', newBedId);

  revalidatePath('/dashboard/tenants');
  revalidatePath('/dashboard/rooms');
  return { success: true };
}

export async function getAvailableBeds(roomId?: string) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireTenantPermission('read');

  let query = supabase
    .from('beds')
    .select('id, number, label, room_id, room:room_id (id, number)')
    .eq('workspace_id', workspaceId)
    .eq('is_occupied', false)
    .eq('is_active', true);

  if (roomId) {
    query = query.eq('room_id', roomId);
  }

  const { data, error } = await query.order('number');

  if (error) return { error: error.message };
  return { beds: data };
}