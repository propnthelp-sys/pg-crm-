import { createServerSupabaseClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const supabase = createServerSupabaseClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: member } = await supabase
    .from('pg_workspace_members')
    .select('workspace_id')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .single();

  if (!member) {
    return NextResponse.json({ error: 'No workspace found' }, { status: 404 });
  }

  const workspaceId = member.workspace_id;

  // Get rooms with available beds
  const { data: rooms } = await supabase
    .from('rooms')
    .select(`
      id, number, sharing_type, monthly_rent,
      floor:floor_id (id, number, building:building_id (id, name, code)),
      beds:beds (id, number, is_occupied)
    `)
    .eq('workspace_id', workspaceId)
    .eq('is_active', true)
    .order('number');

  const roomsWithAvailability = rooms?.map(room => ({
    ...room,
    building_code: room.floor?.building?.code || '',
    occupied_beds: room.beds?.filter(b => b.is_occupied).length || 0,
    total_beds: room.beds?.length || 0,
    available_beds: room.beds?.filter(b => !b.is_occupied) || [],
  })).filter(r => r.available_beds.length > 0) || [];

  return NextResponse.json({ rooms: roomsWithAvailability });
}