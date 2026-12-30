import { createServerSupabaseClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI;

const SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action') || 'connect';
  const workspaceSlug = searchParams.get('workspace');

  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URI) {
    return NextResponse.json({ error: 'Google OAuth not configured' }, { status: 500 });
  }

  const supabase = createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/login`);
  }

  if (action === 'connect') {
    if (!workspaceSlug) {
      return NextResponse.json({ error: 'Workspace slug required' }, { status: 400 });
    }

    // Verify user owns this workspace
    const { data: workspace } = await supabase
      .from('pg_workspaces')
      .select('id, owner_id')
      .eq('slug', workspaceSlug)
      .single();

    if (!workspace || workspace.owner_id !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Generate OAuth URL
    const oauthUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    oauthUrl.searchParams.set('client_id', GOOGLE_CLIENT_ID);
    oauthUrl.searchParams.set('redirect_uri', GOOGLE_REDIRECT_URI);
    oauthUrl.searchParams.set('response_type', 'code');
    oauthUrl.searchParams.set('scope', SCOPES.join(' '));
    oauthUrl.searchParams.set('access_type', 'offline');
    oauthUrl.searchParams.set('prompt', 'consent');
    oauthUrl.searchParams.set('state', JSON.stringify({ workspaceSlug }));

    return NextResponse.redirect(oauthUrl.toString());
  }

  if (action === 'disconnect') {
    if (!workspaceSlug) {
      return NextResponse.json({ error: 'Workspace slug required' }, { status: 400 });
    }

    const { data: workspace } = await supabase
      .from('pg_workspaces')
      .select('id, owner_id')
      .eq('slug', workspaceSlug)
      .single();

    if (!workspace || workspace.owner_id !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Disconnect Google Drive
    await supabase
      .from('pg_workspaces')
      .update({
        google_drive_connected: false,
        google_drive_folder_id: null,
        google_access_token: null,
        google_refresh_token: null,
        google_token_expires_at: null,
      })
      .eq('id', workspace.id);

    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}