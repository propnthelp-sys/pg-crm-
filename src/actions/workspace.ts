'use server';

import { createServerSupabaseClient, createAdminClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

// =============================================================================
// Validation Schemas
// =============================================================================

const pgWorkspaceSchema = z.object({
  name: z.string().min(2, 'PG name must be at least 2 characters').max(100),
  slug: z.string().min(2, 'Slug must be at least 2 characters').max(50).regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens'),
  ownerName: z.string().min(2, 'Owner name is required').max(100),
  ownerPhone: z.string().min(10, 'Valid phone number required').max(20),
  ownerEmail: z.string().email('Valid email required'),
  address: z.string().min(5, 'Address is required').max(200),
  city: z.string().min(2, 'City is required').max(50),
  state: z.string().min(2, 'State is required').max(50),
  pincode: z.string().regex(/^\d{6}$/, 'PIN code must be 6 digits'),
  buildingsCount: z.number().int().min(1, 'At least 1 building').max(50),
  pgType: z.enum(['men', 'women', 'co-living']),
  description: z.string().max(1000).optional(),
});

const workspaceSettingsSchema = z.object({
  require_aadhaar: z.boolean().optional(),
  allow_daily_guests: z.boolean().optional(),
  auto_checkout_time: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
  data_retention_days: z.number().int().min(1).max(365).optional(),
  rent_due_day: z.number().int().min(1).max(28).optional(),
  late_fee_amount: z.number().min(0).optional(),
  late_fee_grace_days: z.number().int().min(0).max(30).optional(),
  currency: z.string().length(3).optional(),
  timezone: z.string().optional(),
  notification_email: z.string().email().nullable().optional(),
  whatsapp_number: z.string().nullable().optional(),
});

// =============================================================================
// Helper Functions
// =============================================================================

async function getCurrentWorkspaceId(): Promise<string | null> {
  const supabase = createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: member } = await supabase
    .from('pg_workspace_members')
    .select('workspace_id')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .single();

  return member?.workspace_id || null;
}

async function requireWorkspaceAccess(workspaceId?: string): Promise<string> {
  const supabase = createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Unauthorized');

  const targetWorkspaceId = workspaceId || await getCurrentWorkspaceId();
  if (!targetWorkspaceId) throw new Error('No workspace found');

  const { data: member } = await supabase
    .from('pg_workspace_members')
    .select('role, permissions')
    .eq('workspace_id', targetWorkspaceId)
    .eq('user_id', user.id)
    .eq('is_active', true)
    .single();

  if (!member) throw new Error('Access denied to this workspace');

  return targetWorkspaceId;
}

function checkPermission(member: { role: string; permissions: Record<string, boolean> }, permission: string): boolean {
  if (member.role === 'owner') return true;
  return member.permissions?.[permission] === true;
}

// =============================================================================
// Workspace Actions
// =============================================================================

export async function createWorkspace(formData: FormData) {
  const supabase = createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized' };

  // Parse and validate form data
  const rawData = {
    name: formData.get('name') as string,
    slug: formData.get('slug') as string,
    ownerName: formData.get('ownerName') as string,
    ownerPhone: formData.get('ownerPhone') as string,
    ownerEmail: formData.get('ownerEmail') as string,
    address: formData.get('address') as string,
    city: formData.get('city') as string,
    state: formData.get('state') as string,
    pincode: formData.get('pincode') as string,
    buildingsCount: parseInt(formData.get('buildingsCount') as string) || 1,
    pgType: formData.get('pgType') as string,
    description: formData.get('description') as string,
  };

  const validated = pgWorkspaceSchema.safeParse(rawData);
  if (!validated.success) {
    return { error: validated.error.errors[0].message };
  }

  const data = validated.data;

  // Check if slug is already taken
  const { data: existingSlug } = await supabase
    .from('pg_workspaces')
    .select('id')
    .eq('slug', data.slug)
    .single();

  if (existingSlug) {
    return { error: 'This slug is already taken. Please choose another.' };
  }

  // Check if user already owns a workspace
  const { data: existingWorkspace } = await supabase
    .from('pg_workspaces')
    .select('id')
    .eq('owner_id', user.id)
    .single();

  if (existingWorkspace) {
    return { error: 'You already have a PG workspace. Contact support for additional workspaces.' };
  }

  // Create workspace
  const { data: workspace, error: workspaceError } = await supabase
    .from('pg_workspaces')
    .insert({
      owner_id: user.id,
      name: data.name,
      slug: data.slug,
      address: data.address,
      city: data.city,
      state: data.state,
      pincode: data.pincode,
      phone: data.ownerPhone,
      email: data.ownerEmail,
      settings: {
        ...pgWorkspaceSchema.shape.settings.default,
        pg_type: data.pgType,
        buildings_count: data.buildingsCount,
        description: data.description,
      },
    })
    .select()
    .single();

  if (workspaceError) {
    return { error: workspaceError.message };
  }

  // Add owner as workspace member
  const { error: memberError } = await supabase
    .from('pg_workspace_members')
    .insert({
      workspace_id: workspace.id,
      user_id: user.id,
      role: 'owner',
      permissions: {
        can_manage_tenants: true,
        can_manage_rooms: true,
        can_manage_payments: true,
        can_manage_daily_guests: true,
        can_view_reports: true,
        can_manage_staff: true,
        can_manage_settings: true,
        can_access_google_drive: true,
        can_manage_qr: true,
      },
      joined_at: new Date().toISOString(),
    });

  if (memberError) {
    // Cleanup workspace if member creation fails
    await supabase.from('pg_workspaces').delete().eq('id', workspace.id);
    return { error: 'Failed to create workspace membership' };
  }

  // Update user profile role
  await supabase
    .from('profiles')
    .update({ role: 'pg_owner' })
    .eq('id', user.id);

  revalidatePath('/onboarding');
  return { success: true, workspaceId: workspace.id };
}

export async function getWorkspace(workspaceId?: string) {
  const supabase = createServerSupabaseClient();
  const targetId = workspaceId || await getCurrentWorkspaceId();
  if (!targetId) return { error: 'No workspace found' };

  const { data, error } = await supabase
    .from('pg_workspaces')
    .select('*')
    .eq('id', targetId)
    .single();

  if (error) return { error: error.message };
  return { workspace: data };
}

export async function updateWorkspaceSettings(settings: Record<string, unknown>) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireWorkspaceAccess();

  // Check permissions
  const { data: { user } } = await supabase.auth.getUser();
  const { data: member } = await supabase
    .from('pg_workspace_members')
    .select('role, permissions')
    .eq('workspace_id', workspaceId)
    .eq('user_id', user?.id)
    .single();

  if (!member || !checkPermission(member, 'can_manage_settings')) {
    return { error: 'Permission denied' };
  }

  const validated = workspaceSettingsSchema.safeParse(settings);
  if (!validated.success) {
    return { error: validated.error.errors[0].message };
  }

  const { error } = await supabase
    .from('pg_workspaces')
    .update({ settings: validated.data })
    .eq('id', workspaceId);

  if (error) return { error: error.message };

  revalidatePath('/dashboard/settings');
  return { success: true };
}

export async function getWorkspaceMembers(workspaceId?: string) {
  const supabase = createServerSupabaseClient();
  const targetId = workspaceId || await getCurrentWorkspaceId();
  if (!targetId) return { error: 'No workspace found' };

  const { data, error } = await supabase
    .from('pg_workspace_members')
    .select(`
      *,
      profiles:user_id (id, full_name, email, avatar_url, phone, role)
    `)
    .eq('workspace_id', targetId)
    .eq('is_active', true);

  if (error) return { error: error.message };
  return { members: data };
}

export async function inviteStaffMember(formData: FormData) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireWorkspaceAccess();

  const { data: { user } } = await supabase.auth.getUser();
  const { data: member } = await supabase
    .from('pg_workspace_members')
    .select('role, permissions')
    .eq('workspace_id', workspaceId)
    .eq('user_id', user?.id)
    .single();

  if (!member || !checkPermission(member, 'can_manage_staff')) {
    return { error: 'Permission denied' };
  }

  const email = formData.get('email') as string;
  const role = formData.get('role') as 'admin' | 'staff';
  const permissions = JSON.parse(formData.get('permissions') as string);

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Valid email required' };
  }

  // Check if user exists
  const { data: existingUser } = await supabase
    .from('profiles')
    .select('id')
    .eq('email', email)
    .single();

  let userId: string;

  if (existingUser) {
    userId = existingUser.id;
    
    // Check if already a member
    const { data: existingMember } = await supabase
      .from('pg_workspace_members')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('user_id', userId)
      .single();

    if (existingMember) {
      return { error: 'User is already a member of this workspace' };
    }
  } else {
    // Invite via Supabase Auth
    const { data: inviteData, error: inviteError } = await supabase.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/login`,
      data: { role: 'staff' },
    });

    if (inviteError) return { error: inviteError.message };
    userId = inviteData.user.id;
  }

  const { error } = await supabase
    .from('pg_workspace_members')
    .insert({
      workspace_id: workspaceId,
      user_id: userId,
      role,
      permissions,
      invited_by: user?.id,
    });

  if (error) return { error: error.message };

  revalidatePath('/dashboard/staff');
  return { success: true };
}

export async function updateStaffPermissions(memberId: string, permissions: Record<string, boolean>) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireWorkspaceAccess();

  const { data: { user } } = await supabase.auth.getUser();
  const { data: currentMember } = await supabase
    .from('pg_workspace_members')
    .select('role, permissions')
    .eq('workspace_id', workspaceId)
    .eq('user_id', user?.id)
    .single();

  if (!currentMember || !checkPermission(currentMember, 'can_manage_staff')) {
    return { error: 'Permission denied' };
  }

  // Cannot modify owner
  const { data: targetMember } = await supabase
    .from('pg_workspace_members')
    .select('role')
    .eq('id', memberId)
    .single();

  if (targetMember?.role === 'owner') {
    return { error: 'Cannot modify owner permissions' };
  }

  const { error } = await supabase
    .from('pg_workspace_members')
    .update({ permissions })
    .eq('id', memberId);

  if (error) return { error: error.message };

  revalidatePath('/dashboard/staff');
  return { success: true };
}

export async function removeStaffMember(memberId: string) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireWorkspaceAccess();

  const { data: { user } } = await supabase.auth.getUser();
  const { data: currentMember } = await supabase
    .from('pg_workspace_members')
    .select('role, permissions')
    .eq('workspace_id', workspaceId)
    .eq('user_id', user?.id)
    .single();

  if (!currentMember || !checkPermission(currentMember, 'can_manage_staff')) {
    return { error: 'Permission denied' };
  }

  // Cannot remove owner
  const { data: targetMember } = await supabase
    .from('pg_workspace_members')
    .select('role')
    .eq('id', memberId)
    .single();

  if (targetMember?.role === 'owner') {
    return { error: 'Cannot remove owner' };
  }

  const { error } = await supabase
    .from('pg_workspace_members')
    .update({ is_active: false })
    .eq('id', memberId);

  if (error) return { error: error.message };

  revalidatePath('/dashboard/staff');
  return { success: true };
}