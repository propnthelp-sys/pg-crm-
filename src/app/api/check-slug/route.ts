import { createServerSupabaseClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get('slug');

  if (!slug || slug.length < 2) {
    return NextResponse.json({ available: false, error: 'Slug too short' });
  }

  if (!/^[a-z0-9-]+$/.test(slug)) {
    return NextResponse.json({ available: false, error: 'Invalid slug format' });
  }

  const supabase = createServerSupabaseClient();

  const { data, error } = await supabase
    .from('pg_workspaces')
    .select('id')
    .eq('slug', slug)
    .single();

  if (error && error.code !== 'PGRST116') {
    return NextResponse.json({ available: false, error: 'Database error' });
  }

  return NextResponse.json({ available: !data });
}