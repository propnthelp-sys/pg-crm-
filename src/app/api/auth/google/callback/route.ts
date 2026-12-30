import { createServerSupabaseClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI;

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');

  if (error) {
    console.error('Google OAuth error:', error);
    return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/dashboard/google-drive?error=oauth_failed`);
  }

  if (!code) {
    return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/dashboard/google-drive?error=no_code`);
  }

  let workspaceSlug: string | null = null;
  try {
    if (state) {
      const parsed = JSON.parse(state);
      workspaceSlug = parsed.workspaceSlug;
    }
  } catch {
    console.error('Invalid state parameter');
  }

  if (!workspaceSlug) {
    return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/dashboard/google-drive?error=invalid_state`);
  }

  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URI) {
    return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/dashboard/google-drive?error=oauth_not_configured`);
  }

  try {
    // Exchange code for tokens
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        code,
        grant_type: 'authorization_code',
        redirect_uri: GOOGLE_REDIRECT_URI,
      }),
    });

    const tokens = await tokenResponse.json();

    if (!tokenResponse.ok) {
      console.error('Token exchange failed:', tokens);
      return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/dashboard/google-drive?error=token_exchange_failed`);
    }

    const { access_token, refresh_token, expires_in, scope } = tokens;

    // Get workspace and update with tokens
    const supabase = createServerSupabaseClient();
    const { data: workspace } = await supabase
      .from('pg_workspaces')
      .select('id, owner_id')
      .eq('slug', workspaceSlug)
      .single();

    if (!workspace) {
      return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/dashboard/google-drive?error=workspace_not_found`);
    }

    // Create root folder in Google Drive if not exists
    let folderId = workspace.google_drive_folder_id;
    if (!folderId) {
      folderId = await createOrGetDriveFolder(access_token, 'PG MANAGEMENT');
    }

    // Update workspace with Google Drive connection
    const expiresAt = new Date(Date.now() + expires_in * 1000).toISOString();
    await supabase
      .from('pg_workspaces')
      .update({
        google_drive_connected: true,
        google_drive_folder_id: folderId,
        google_access_token: access_token,
        google_refresh_token: refresh_token || workspace.google_refresh_token, // Keep existing if not provided
        google_token_expires_at: expiresAt,
      })
      .eq('id', workspace.id);

    // Create subfolders
    await createDriveSubfolders(access_token, folderId);

    return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/dashboard/google-drive?connected=true`);
  } catch (error) {
    console.error('OAuth callback error:', error);
    return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/dashboard/google-drive?error=callback_failed`);
  }
}

async function createOrGetDriveFolder(accessToken: string, folderName: string): Promise<string> {
  // Check if folder exists
  const searchResponse = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=name='${folderName}'+and+mimeType='application/vnd.google-apps.folder'+and+trashed=false&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  const searchData = await searchResponse.json();
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  // Create folder
  const createResponse = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });

  const createData = await createResponse.json();
  return createData.id;
}

async function createDriveSubfolders(accessToken: string, parentFolderId: string) {
  const subfolders = ['ACTIVE TENANTS', 'FORMER TENANTS', 'DAILY GUESTS', 'PAYMENT RECEIPTS'];

  for (const subfolder of subfolders) {
    // Check if exists
    const searchResponse = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=name='${subfolder}'+and+'${parentFolderId}'+in+parents+and+mimeType='application/vnd.google-apps.folder'+and+trashed=false&fields=files(id)`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    const searchData = await searchResponse.json();
    if (!searchData.files || searchData.files.length === 0) {
      // Create subfolder
      await fetch('https://www.googleapis.com/drive/v3/files', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: subfolder,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [parentFolderId],
        }),
      });
    }
  }
}