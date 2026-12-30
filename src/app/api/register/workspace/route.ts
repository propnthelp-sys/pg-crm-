import { createServerSupabaseClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get('slug');

  if (!slug) {
    return NextResponse.json({ error: 'Workspace slug required' }, { status: 400 });
  }

  const supabase = createServerSupabaseClient();

  // Get workspace by slug
  const { data: workspace, error } = await supabase
    .from('pg_workspaces')
    .select('id, name, slug, address, city, state, pincode, phone, email, settings, qr_code_data, qr_code_image_url, is_active')
    .eq('slug', slug)
    .eq('is_active', true)
    .single();

  if (error || !workspace) {
    return NextResponse.json({ error: 'Workspace not found' }, { status: 404 });
  }

  // Check if registration is enabled
  const allowRegistration = workspace.settings?.allow_registration !== false;
  if (!allowRegistration) {
    return NextResponse.json({ error: 'Registration is disabled for this workspace' }, { status: 403 });
  }

  return NextResponse.json({ 
    workspace: {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      address: workspace.address,
      city: workspace.city,
      state: workspace.state,
      pincode: workspace.pincode,
      phone: workspace.phone,
      email: workspace.email,
      settings: workspace.settings,
      qr_code_data: workspace.qr_code_data,
      qr_code_image_url: workspace.qr_code_image_url,
    }
  });
}