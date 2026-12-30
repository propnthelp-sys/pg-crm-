import { createServerSupabaseClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const folderId = searchParams.get('folder_id');

  if (!folderId) {
    return NextResponse.json({ error: 'Folder ID required' }, { status: 400 });
  }

  const supabase = createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Get workspace with Google Drive tokens
  const { data: member } = await supabase
    .from('pg_workspace_members')
    .select('workspace_id, role, permissions')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .single();

  if (!member) {
    return NextResponse.json({ error: 'No workspace access' }, { status: 403 });
  }

  const { data: workspace } = await supabase
    .from('pg_workspaces')
    .select('google_access_token, google_refresh_token, google_token_expires_at, google_drive_folder_id')
    .eq('id', member.workspace_id)
    .single();

  if (!workspace || !workspace.google_access_token) {
    return NextResponse.json({ error: 'Google Drive not connected' }, { status: 400 });
  }

  // Check if token is expired
  const isExpired = workspace.google_token_expires_at && new Date(workspace.google_token_expires_at) <= new Date();
  let accessToken = workspace.google_access_token;

  if (isExpired && workspace.google_refresh_token) {
    // Refresh token
    try {
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: process.env.GOOGLE_CLIENT_ID!,
          client_secret: process.env.GOOGLE_CLIENT_SECRET!,
          refresh_token: workspace.google_refresh_token,
          grant_type: 'refresh_token',
        }),
      });

      const tokens = await tokenResponse.json();
      if (tokenResponse.ok && tokens.access_token) {
        accessToken = tokens.access_token;
        // Update workspace with new token
        const expiresAt = new Date(Date.now() + (tokens.expires_in || 3600) * 1000).toISOString();
        await supabase
          .from('pg_workspaces')
          .update({
            google_access_token: tokens.access_token,
            google_token_expires_at: expiresAt,
          })
          .eq('id', member.workspace_id);
      }
    } catch {
      console.error('Token refresh failed');
    }
  }

  try {
    // List subfolders
    const response = await fetch(
      `https://www.googleapis.com/drive/v3/files?q='${folderId}'+in+parents+and+mimeType='application/vnd.google-apps.folder'+and+trashed=false&fields=files(id,name,modifiedTime,createdTime)&orderBy=name`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error('Drive API error:', data);
      return NextResponse.json({ error: 'Failed to fetch folders' }, { status: 500 });
    }

    const folders = (data.files || []).map((file: any) => ({
      id: file.id,
      name: file.name,
      count: 0, // Would need additional API call to get file count
      updated: file.modifiedTime,
    }));

    return NextResponse.json({ folders });
  } catch (error) {
    console.error('Error fetching Drive folders:', error);
    return NextResponse.json({ error: 'Failed to fetch folders' }, { status: 500 });
  }
}