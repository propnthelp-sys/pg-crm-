'use server';

import { createServerSupabaseClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

// =============================================================================
// Validation Schemas
// =============================================================================

const buildingSchema = z.object({
  name: z.string().min(1, 'Building name required').max(100),
  code: z.string().min(1, 'Building code required').max(10).regex(/^[A-Z0-9]+$/, 'Code must be uppercase alphanumeric'),
  description: z.string().max(500).optional(),
  floors_count: z.number().int().min(1).max(50).default(1),
});

const floorSchema = z.object({
  building_id: z.string().uuid(),
  number: z.number().int().min(1).max(100),
  name: z.string().max(50).optional(),
});

const roomSchema = z.object({
  floor_id: z.string().uuid(),
  building_id: z.string().uuid(),
  number: z.string().min(1, 'Room number required').max(20),
  name: z.string().max(100).optional(),
  sharing_type: z.enum(['single', 'double', 'triple', 'quad', 'custom']),
  custom_beds_count: z.number().int().min(1).max(20).optional(),
  monthly_rent: z.number().min(0).default(0),
  daily_rate: z.number().min(0).default(0),
  deposit_amount: z.number().min(0).default(0),
  description: z.string().max(500).optional(),
  amenities: z.array(z.string()).default([]),
});

const bedSchema = z.object({
  room_id: z.string().uuid(),
  number: z.string().min(1, 'Bed number required').max(10),
  label: z.string().max(50).optional(),
});

// =============================================================================
// Helper
// =============================================================================

async function requireRoomPermission(action: 'read' | 'write'): Promise<string> {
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

  const hasPermission = member.role === 'owner' || member.permissions?.can_manage_rooms;
  if (!hasPermission) throw new Error('Permission denied');

  return member.workspace_id;
}

// =============================================================================
// Building Actions
// =============================================================================

export async function getBuildings() {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireRoomPermission('read');

  const { data, error } = await supabase
    .from('buildings')
    .select(`
      *,
      floors:floors (id, number, name, rooms_count)
    `)
    .eq('workspace_id', workspaceId)
    .order('code');

  if (error) return { error: error.message };
  return { buildings: data };
}

export async function createBuilding(formData: FormData) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireRoomPermission('write');

  const rawData = {
    name: formData.get('name') as string,
    code: formData.get('code') as string,
    description: formData.get('description') as string || undefined,
    floors_count: parseInt(formData.get('floors_count') as string) || 1,
  };

  const validated = buildingSchema.safeParse(rawData);
  if (!validated.success) return { error: validated.error.errors[0].message };

  const { data, error } = await supabase
    .from('buildings')
    .insert({ workspace_id: workspaceId, ...validated.data })
    .select()
    .single();

  if (error) return { error: error.message };

  revalidatePath('/dashboard/rooms');
  return { success: true, building: data };
}

export async function updateBuilding(id: string, formData: FormData) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireRoomPermission('write');

  const rawData = {
    name: formData.get('name') as string,
    code: formData.get('code') as string,
    description: formData.get('description') as string || undefined,
    floors_count: parseInt(formData.get('floors_count') as string) || 1,
  };

  const validated = buildingSchema.safeParse(rawData);
  if (!validated.success) return { error: validated.error.errors[0].message };

  const { error } = await supabase
    .from('buildings')
    .update(validated.data)
    .eq('id', id)
    .eq('workspace_id', workspaceId);

  if (error) return { error: error.message };

  revalidatePath('/dashboard/rooms');
  return { success: true };
}

export async function deleteBuilding(id: string) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireRoomPermission('write');

  // Check for rooms
  const { data: rooms } = await supabase
    .from('rooms')
    .select('id')
    .eq('building_id', id)
    .limit(1);

  if (rooms && rooms.length > 0) {
    return { error: 'Cannot delete building with existing rooms. Delete rooms first.' };
  }

  const { error } = await supabase
    .from('buildings')
    .delete()
    .eq('id', id)
    .eq('workspace_id', workspaceId);

  if (error) return { error: error.message };

  revalidatePath('/dashboard/rooms');
  return { success: true };
}

// =============================================================================
// Floor Actions
// =============================================================================

export async function getFloors(buildingId?: string) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireRoomPermission('read');

  let query = supabase
    .from('floors')
    .select(`
      *,
      building:building_id (id, name, code),
      rooms:rooms (id, number, sharing_type, is_active)
    `)
    .eq('workspace_id', workspaceId)
    .order('number');

  if (buildingId) query = query.eq('building_id', buildingId);

  const { data, error } = await query;

  if (error) return { error: error.message };
  return { floors: data };
}

export async function createFloor(formData: FormData) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireRoomPermission('write');

  const rawData = {
    building_id: formData.get('building_id') as string,
    number: parseInt(formData.get('number') as string),
    name: formData.get('name') as string || undefined,
  };

  const validated = floorSchema.safeParse(rawData);
  if (!validated.success) return { error: validated.error.errors[0].message };

  // Verify building belongs to workspace
  const { data: building } = await supabase
    .from('buildings')
    .select('id')
    .eq('id', validated.data.building_id)
    .eq('workspace_id', workspaceId)
    .single();

  if (!building) return { error: 'Building not found' };

  const { data, error } = await supabase
    .from('floors')
    .insert({ workspace_id: workspaceId, ...validated.data })
    .select()
    .single();

  if (error) return { error: error.message };

  // Update building floors_count
  await supabase.rpc('increment_building_floors', { building_id: validated.data.building_id });

  revalidatePath('/dashboard/rooms');
  return { success: true, floor: data };
}

export async function deleteFloor(id: string) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireRoomPermission('write');

  // Check for rooms
  const { data: rooms } = await supabase
    .from('rooms')
    .select('id')
    .eq('floor_id', id)
    .limit(1);

  if (rooms && rooms.length > 0) {
    return { error: 'Cannot delete floor with existing rooms. Delete rooms first.' };
  }

  const { data: floor } = await supabase
    .from('floors')
    .select('building_id')
    .eq('id', id)
    .eq('workspace_id', workspaceId)
    .single();

  const { error } = await supabase
    .from('floors')
    .delete()
    .eq('id', id)
    .eq('workspace_id', workspaceId);

  if (error) return { error: error.message };

  if (floor) {
    await supabase.rpc('decrement_building_floors', { building_id: floor.building_id });
  }

  revalidatePath('/dashboard/rooms');
  return { success: true };
}

// =============================================================================
// Room Actions
// =============================================================================

export async function getRooms(params?: {
  building_id?: string;
  floor_id?: string;
  status?: string;
}) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireRoomPermission('read');

  let query = supabase
    .from('rooms')
    .select(`
      *,
      floor:floor_id (id, number, building:building_id (id, name, code)),
      beds:beds (id, number, is_occupied, current_tenant_id, current_guest_id)
    `)
    .eq('workspace_id', workspaceId)
    .order('number');

  if (params?.building_id) query = query.eq('building_id', params.building_id);
  if (params?.floor_id) query = query.eq('floor_id', params.floor_id);
  if (params?.status === 'active') query = query.eq('is_active', true);
  if (params?.status === 'inactive') query = query.eq('is_active', false);

  const { data, error } = await query;

  if (error) return { error: error.message };

  // Add computed occupancy
  const roomsWithOccupancy = data?.map(room => ({
    ...room,
    occupied_beds: room.beds?.filter((b: any) => b.is_occupied).length || 0,
    total_beds: room.beds?.length || 0,
  })) || [];

  return { rooms: roomsWithOccupancy };
}

export async function createRoom(formData: FormData) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireRoomPermission('write');

  const rawData = {
    floor_id: formData.get('floor_id') as string,
    building_id: formData.get('building_id') as string,
    number: formData.get('number') as string,
    name: formData.get('name') as string || undefined,
    sharing_type: formData.get('sharing_type') as string,
    custom_beds_count: formData.get('custom_beds_count') ? parseInt(formData.get('custom_beds_count') as string) : undefined,
    monthly_rent: parseFloat(formData.get('monthly_rent') as string) || 0,
    daily_rate: parseFloat(formData.get('daily_rate') as string) || 0,
    deposit_amount: parseFloat(formData.get('deposit_amount') as string) || 0,
    description: formData.get('description') as string || undefined,
    amenities: JSON.parse(formData.get('amenities') as string || '[]'),
  };

  const validated = roomSchema.safeParse(rawData);
  if (!validated.success) return { error: validated.error.errors[0].message };

  // Verify floor and building belong to workspace
  const { data: floor } = await supabase
    .from('floors')
    .select('id, building_id')
    .eq('id', validated.data.floor_id)
    .eq('workspace_id', workspaceId)
    .single();

  if (!floor) return { error: 'Floor not found' };
  if (floor.building_id !== validated.data.building_id) {
    return { error: 'Floor does not belong to selected building' };
  }

  // Determine bed count
  const sharingType = validated.data.sharing_type;
  let bedCount = 0;
  switch (sharingType) {
    case 'single': bedCount = 1; break;
    case 'double': bedCount = 2; break;
    case 'triple': bedCount = 3; break;
    case 'quad': bedCount = 4; break;
    case 'custom': bedCount = validated.data.custom_beds_count || 1; break;
  }

  // Create room
  const { data: room, error } = await supabase
    .from('rooms')
    .insert({ workspace_id: workspaceId, ...validated.data })
    .select()
    .single();

  if (error) return { error: error.message };

  // Create beds
  const beds = Array.from({ length: bedCount }, (_, i) => ({
    room_id: room.id,
    workspace_id: workspaceId,
    number: String(i + 1),
    label: `Bed ${i + 1}`,
  }));

  const { error: bedsError } = await supabase.from('beds').insert(beds);
  if (bedsError) {
    await supabase.from('rooms').delete().eq('id', room.id);
    return { error: bedsError.message };
  }

  // Update floor rooms_count
  await supabase.rpc('increment_floor_rooms', { floor_id: validated.data.floor_id });

  revalidatePath('/dashboard/rooms');
  return { success: true, room };
}

export async function updateRoom(id: string, formData: FormData) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireRoomPermission('write');

  const rawData = {
    number: formData.get('number') as string,
    name: formData.get('name') as string || undefined,
    sharing_type: formData.get('sharing_type') as string,
    custom_beds_count: formData.get('custom_beds_count') ? parseInt(formData.get('custom_beds_count') as string) : undefined,
    monthly_rent: parseFloat(formData.get('monthly_rent') as string) || 0,
    daily_rate: parseFloat(formData.get('daily_rate') as string) || 0,
    deposit_amount: parseFloat(formData.get('deposit_amount') as string) || 0,
    description: formData.get('description') as string || undefined,
    amenities: JSON.parse(formData.get('amenities') as string || '[]'),
    is_active: formData.get('is_active') === 'true',
  };

  const validated = roomSchema.partial().safeParse(rawData);
  if (!validated.success) return { error: validated.error.errors[0].message };

  const { error } = await supabase
    .from('rooms')
    .update(validated.data)
    .eq('id', id)
    .eq('workspace_id', workspaceId);

  if (error) return { error: error.message };

  revalidatePath('/dashboard/rooms');
  return { success: true };
}

export async function deleteRoom(id: string) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireRoomPermission('write');

  // Check for occupants
  const { data: beds } = await supabase
    .from('beds')
    .select('id, is_occupied')
    .eq('room_id', id)
    .eq('workspace_id', workspaceId);

  const occupiedBeds = beds?.filter(b => b.is_occupied).length || 0;
  if (occupiedBeds > 0) {
    return { error: `Cannot delete room with ${occupiedBeds} occupied bed(s). Transfer occupants first.` };
  }

  const { data: room } = await supabase
    .from('rooms')
    .select('floor_id')
    .eq('id', id)
    .eq('workspace_id', workspaceId)
    .single();

  // Delete beds first
  await supabase.from('beds').delete().eq('room_id', id).eq('workspace_id', workspaceId);

  // Delete room
  const { error } = await supabase
    .from('rooms')
    .delete()
    .eq('id', id)
    .eq('workspace_id', workspaceId);

  if (error) return { error: error.message };

  if (room) {
    await supabase.rpc('decrement_floor_rooms', { floor_id: room.floor_id });
  }

  revalidatePath('/dashboard/rooms');
  return { success: true };
}

// =============================================================================
// Bed Actions
// =============================================================================

export async function getBeds(roomId: string) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireRoomPermission('read');

  const { data, error } = await supabase
    .from('beds')
    .select(`
      *,
      tenant:current_tenant_id (id, full_name, tenant_number),
      guest:current_guest_id (id, full_name, guest_number)
    `)
    .eq('room_id', roomId)
    .eq('workspace_id', workspaceId)
    .order('number');

  if (error) return { error: error.message };
  return { beds: data };
}

export async function updateBedStatus(id: string, status: 'available' | 'maintenance') {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireRoomPermission('write');

  const isOccupied = status === 'maintenance' ? true : false; // maintenance = not available

  const { error } = await supabase
    .from('beds')
    .update({ is_occupied: isOccupied })
    .eq('id', id)
    .eq('workspace_id', workspaceId);

  if (error) return { error: error.message };

  revalidatePath('/dashboard/rooms');
  return { success: true };
}