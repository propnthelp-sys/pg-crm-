import { createServerSupabaseClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const roomId = searchParams.get('room_id');

  if (!roomId) {
    return NextResponse.json({ error: 'Room ID required' }, { status: 400 });
  }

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

  const { data: beds } = await supabase
    .from('beds')
    .select('id, number, label')
    .eq('room_id', roomId)
    .eq('workspace_id', member.workspace_id)
    .eq('is_occupied', false)
    .order('number');

  return NextResponse.json({ beds: beds || [] });
}