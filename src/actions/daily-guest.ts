'use server';

import { createServerSupabaseClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

// =============================================================================
// Validation Schemas
// =============================================================================

const dailyGuestSchema = z.object({
  full_name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  phone: z.string().min(10, 'Valid phone required').max(20),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  address: z.string().max(500).optional().or(z.literal('')),
  id_document_type: z.enum(['aadhaar', 'pan', 'passport', 'driving_license', 'photo', 'other']).optional().nullable(),
  id_document_number: z.string().optional().nullable(),
  id_document_drive_file_id: z.string().optional().nullable(),
  photo_url: z.string().optional().nullable(),
  photo_drive_file_id: z.string().optional().nullable(),
  checkin_date: z.string().refine(d => !isNaN(Date.parse(d)), 'Invalid check-in date'),
  checkin_time: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)'),
  expected_checkout_date: z.string().refine(d => !isNaN(Date.parse(d)), 'Invalid expected checkout date'),
  expected_checkout_time: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)'),
  room_id: z.string().uuid().optional().nullable(),
  bed_id: z.string().uuid().optional().nullable(),
  daily_rate: z.number().positive('Daily rate must be positive'),
  advance_paid: z.number().min(0).default(0),
  notes: z.string().max(1000).optional().or(z.literal('')),
});

const dailyGuestUpdateSchema = dailyGuestSchema.partial().extend({
  id: z.string().uuid(),
  checkout_date: z.string().optional().nullable(),
  checkout_time: z.string().optional().nullable(),
  status: z.enum(['checked_in', 'checked_out', 'expired', 'cancelled']).optional(),
  payment_status: z.enum(['pending', 'completed', 'failed', 'refunded', 'partial']).optional(),
  remaining_amount: z.number().optional(),
});

// =============================================================================
// Helper Functions
// =============================================================================

async function requireDailyGuestPermission(action: 'read' | 'write'): Promise<string> {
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

  const hasPermission = member.role === 'owner' || member.permissions?.can_manage_daily_guests;
  if (!hasPermission) throw new Error('Permission denied');

  return member.workspace_id;
}

// =============================================================================
// Daily Guest Actions
// =============================================================================

export async function getDailyGuests(params?: {
  search?: string;
  status?: string;
  room_id?: string;
  page?: number;
  limit?: number;
}) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireDailyGuestPermission('read');

  let query = supabase
    .from('daily_guests')
    .select(`
      *,
      room:room_id (id, number, floor_id, building_id),
      bed:bed_id (id, number),
      created_by_profile:profiles!created_by (full_name)
    `)
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (params?.search) {
    query = query.or(`full_name.ilike.%${params.search}%,phone.ilike.%${params.search}%,guest_number.ilike.%${params.search}%`);
  }
  if (params?.status && params.status !== 'all') {
    query = query.eq('status', params.status);
  }
  if (params?.room_id) {
    query = query.eq('room_id', params.room_id);
  }

  const page = params?.page || 1;
  const limit = params?.limit || 20;
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  query = query.range(from, to);

  const { data, error, count } = await query;

  if (error) return { error: error.message };

  return { guests: data, total: count || 0, page, limit };
}

export async function getDailyGuestById(id: string) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireDailyGuestPermission('read');

  const { data, error } = await supabase
    .from('daily_guests')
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
  return { guest: data };
}

export async function createDailyGuest(formData: FormData) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireDailyGuestPermission('write');

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized' };

  const rawData = {
    full_name: formData.get('full_name') as string,
    phone: formData.get('phone') as string,
    email: formData.get('email') as string || undefined,
    address: formData.get('address') as string || undefined,
    id_document_type: formData.get('id_document_type') as string || undefined,
    id_document_number: formData.get('id_document_number') as string || undefined,
    id_document_drive_file_id: formData.get('id_document_drive_file_id') as string || undefined,
    photo_url: formData.get('photo_url') as string || undefined,
    photo_drive_file_id: formData.get('photo_drive_file_id') as string || undefined,
    checkin_date: formData.get('checkin_date') as string,
    checkin_time: formData.get('checkin_time') as string,
    expected_checkout_date: formData.get('expected_checkout_date') as string,
    expected_checkout_time: formData.get('expected_checkout_time') as string,
    room_id: formData.get('room_id') as string || null,
    bed_id: formData.get('bed_id') as string || null,
    daily_rate: parseFloat(formData.get('daily_rate') as string) || 0,
    advance_paid: parseFloat(formData.get('advance_paid') as string) || 0,
    notes: formData.get('notes') as string || undefined,
  };

  const validated = dailyGuestSchema.safeParse(rawData);
  if (!validated.success) {
    return { error: validated.error.errors[0].message };
  }

  const data = validated.data;

  // Check for duplicate phone in active guests
  const { data: existingGuest } = await supabase
    .from('daily_guests')
    .select('id')
    .eq('workspace_id', workspaceId)
    .eq('phone', data.phone)
    .eq('status', 'checked_in')
    .single();

  if (existingGuest) {
    return { error: 'A guest with this phone number is currently checked in' };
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

  // Calculate total days and amount
  const checkin = new Date(`${data.checkin_date}T${data.checkin_time}`);
  const checkout = new Date(`${data.expected_checkout_date}T${data.expected_checkout_time}`);
  const totalDays = Math.max(1, Math.ceil((checkout.getTime() - checkin.getTime()) / (1000 * 60 * 60 * 24)));
  const totalAmount = totalDays * data.daily_rate;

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
  const { data: guest, error } = await supabase
    .from('daily_guests')
    .insert({
      workspace_id: workspaceId,
      guest_number,
      ...data,
      total_days: totalDays,
      total_amount: totalAmount,
      remaining_amount: totalAmount - data.advance_paid,
      payment_status: data.advance_paid >= totalAmount ? 'completed' : 
                      data.advance_paid > 0 ? 'partial' : 'pending',
      status: data.bed_id ? 'checked_in' : 'pending_approval',
      auto_checkout_scheduled: true,
      cleanup_scheduled: true,
      created_by: user.id,
    })
    .select()
    .single();

  if (error) return { error: error.message };

  // Update bed occupancy
  if (data.bed_id) {
    await supabase
      .from('beds')
      .update({ is_occupied: true, current_guest_id: guest.id })
      .eq('id', data.bed_id);
  }

  revalidatePath('/dashboard/daily-guests');
  return { success: true, guest };
}

export async function updateDailyGuest(formData: FormData) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireDailyGuestPermission('write');

  const id = formData.get('id') as string;
  if (!id) return { error: 'Guest ID required' };

  const rawData = {
    id,
    full_name: formData.get('full_name') as string,
    phone: formData.get('phone') as string,
    email: formData.get('email') as string || undefined,
    address: formData.get('address') as string || undefined,
    id_document_type: formData.get('id_document_type') as string || undefined,
    id_document_number: formData.get('id_document_number') as string || undefined,
    id_document_drive_file_id: formData.get('id_document_drive_file_id') as string || undefined,
    photo_url: formData.get('photo_url') as string || undefined,
    photo_drive_file_id: formData.get('photo_drive_file_id') as string || undefined,
    checkin_date: formData.get('checkin_date') as string,
    checkin_time: formData.get('checkin_time') as string,
    checkout_date: formData.get('checkout_date') as string || null,
    checkout_time: formData.get('checkout_time') as string || null,
    expected_checkout_date: formData.get('expected_checkout_date') as string,
    expected_checkout_time: formData.get('expected_checkout_time') as string,
    room_id: formData.get('room_id') as string || null,
    bed_id: formData.get('bed_id') as string || null,
    daily_rate: parseFloat(formData.get('daily_rate') as string) || 0,
    advance_paid: parseFloat(formData.get('advance_paid') as string) || 0,
    status: formData.get('status') as string || undefined,
    payment_status: formData.get('payment_status') as string || undefined,
    notes: formData.get('notes') as string || undefined,
  };

  const validated = dailyGuestUpdateSchema.safeParse(rawData);
  if (!validated.success) {
    return { error: validated.error.errors[0].message };
  }

  const data = validated.data;

  // Check for duplicate phone (excluding current guest)
  if (data.phone) {
    const { data: existingGuest } = await supabase
      .from('daily_guests')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('phone', data.phone)
      .neq('id', id)
      .eq('status', 'checked_in')
      .single();

    if (existingGuest) {
      return { error: 'A guest with this phone number is currently checked in' };
    }
  }

  // Get current guest for bed change detection
  const { data: currentGuest } = await supabase
    .from('daily_guests')
    .select('bed_id, room_id, expected_checkout_date, expected_checkout_time, daily_rate')
    .eq('id', id)
    .eq('workspace_id', workspaceId)
    .single();

  if (!currentGuest) return { error: 'Guest not found' };

  // Validate new bed availability
  if (data.bed_id && data.bed_id !== currentGuest.bed_id) {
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

  // Recalculate totals if dates/rates changed
  let updateData: Record<string, unknown> = { ...data };
  delete updateData.id;

  if (data.checkin_date && data.checkin_time && data.expected_checkout_date && data.expected_checkout_time) {
    const dailyRate = data.daily_rate || currentGuest.daily_rate;
    const checkin = new Date(`${data.checkin_date}T${data.checkin_time}`);
    const checkout = new Date(`${data.expected_checkout_date}T${data.expected_checkout_time}`);
    const totalDays = Math.max(1, Math.ceil((checkout.getTime() - checkin.getTime()) / (1000 * 60 * 60 * 24)));
    const totalAmount = totalDays * dailyRate;
    
    updateData.total_days = totalDays;
    updateData.total_amount = totalAmount;
    updateData.remaining_amount = totalAmount - (data.advance_paid || 0);
  }

  const { error } = await supabase
    .from('daily_guests')
    .update(updateData)
    .eq('id', id)
    .eq('workspace_id', workspaceId);

  if (error) return { error: error.message };

  // Handle bed changes
  if (data.bed_id !== currentGuest.bed_id) {
    // Release old bed
    if (currentGuest.bed_id) {
      await supabase
        .from('beds')
        .update({ is_occupied: false, current_guest_id: null })
        .eq('id', currentGuest.bed_id);
    }
    // Occupy new bed
    if (data.bed_id) {
      await supabase
        .from('beds')
        .update({ is_occupied: true, current_guest_id: id })
        .eq('id', data.bed_id);
    }
  }

  // Handle checkout
  if (data.status === 'checked_out' && currentGuest.status !== 'checked_out') {
    const checkoutDate = data.checkout_date || new Date().toISOString().split('T')[0];
    const checkoutTime = data.checkout_time || new Date().toTimeString().slice(0, 5);
    
    await supabase
      .from('daily_guests')
      .update({ 
        checkout_date: checkoutDate,
        checkout_time: checkoutTime,
        auto_checkout_scheduled: false,
      })
      .eq('id', id);

    // Release bed
    if (currentGuest.bed_id) {
      await supabase
        .from('beds')
        .update({ is_occupied: false, current_guest_id: null })
        .eq('id', currentGuest.bed_id);
    }
  }

  revalidatePath('/dashboard/daily-guests');
  revalidatePath(`/dashboard/daily-guests/${id}`);
  return { success: true };
}

export async function checkInGuest(guestId: string, bedId: string) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireDailyGuestPermission('write');

  // Validate bed
  const { data: bed } = await supabase
    .from('beds')
    .select('id, is_occupied, room_id')
    .eq('id', bedId)
    .eq('workspace_id', workspaceId)
    .single();

  if (!bed) return { error: 'Bed not found' };
  if (bed.is_occupied) return { error: 'Bed is already occupied' };

  // Update guest
  const { error } = await supabase
    .from('daily_guests')
    .update({ 
      bed_id: bedId,
      room_id: bed.room_id,
      status: 'checked_in',
      checkin_date: new Date().toISOString().split('T')[0],
      checkin_time: new Date().toTimeString().slice(0, 5),
    })
    .eq('id', guestId)
    .eq('workspace_id', workspaceId);

  if (error) return { error: error.message };

  // Update bed
  await supabase
    .from('beds')
    .update({ is_occupied: true, current_guest_id: guestId })
    .eq('id', bedId);

  revalidatePath('/dashboard/daily-guests');
  return { success: true };
}

export async function checkOutGuest(guestId: string) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireDailyGuestPermission('write');

  // Get current guest
  const { data: guest } = await supabase
    .from('daily_guests')
    .select('bed_id, status')
    .eq('id', guestId)
    .eq('workspace_id', workspaceId)
    .single();

  if (!guest) return { error: 'Guest not found' };
  if (guest.status === 'checked_out') return { error: 'Guest already checked out' };

  const checkoutDate = new Date().toISOString().split('T')[0];
  const checkoutTime = new Date().toTimeString().slice(0, 5);

  // Update guest
  const { error } = await supabase
    .from('daily_guests')
    .update({
      status: 'checked_out',
      checkout_date: checkoutDate,
      checkout_time: checkoutTime,
      auto_checkout_scheduled: false,
    })
    .eq('id', guestId)
    .eq('workspace_id', workspaceId);

  if (error) return { error: error.message };

  // Release bed
  if (guest.bed_id) {
    await supabase
      .from('beds')
      .update({ is_occupied: false, current_guest_id: null })
      .eq('id', guest.bed_id);
  }

  revalidatePath('/dashboard/daily-guests');
  return { success: true };
}

export async function getTodayCheckins() {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireDailyGuestPermission('read');

  const today = new Date().toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('daily_guests')
    .select(`
      *,
      room:room_id (id, number),
      bed:bed_id (id, number)
    `)
    .eq('workspace_id', workspaceId)
    .eq('status', 'checked_in')
    .eq('checkin_date', today)
    .order('checkin_time');

  if (error) return { error: error.message };
  return { checkins: data || [] };
}

export async function getTodayCheckouts() {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireDailyGuestPermission('read');

  const today = new Date().toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('daily_guests')
    .select(`
      *,
      room:room_id (id, number),
      bed:bed_id (id, number)
    `)
    .eq('workspace_id', workspaceId)
    .eq('status', 'checked_in')
    .eq('expected_checkout_date', today)
    .order('expected_checkout_time');

  if (error) return { error: error.message };
  return { checkouts: data || [] };
}