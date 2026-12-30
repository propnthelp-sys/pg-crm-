import { createServerSupabaseClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { google } from 'googleapis';

// This endpoint syncs documents from PG-CRM to Google Drive
// It uploads tenant photos, documents, and payment receipts

export async function POST(request: NextRequest) {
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

  if (!member || !member.permissions?.can_access_google_drive) {
    return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
  }

  const { data: workspace } = await supabase
    .from('pg_workspaces')
    .select('google_access_token, google_refresh_token, google_token_expires_at, google_drive_folder_id, settings')
    .eq('id', member.workspace_id)
    .single();

  if (!workspace || !workspace.google_access_token) {
    return NextResponse.json({ error: 'Google Drive not connected' }, { status: 400 });
  }

  // Check if token is expired
  const isExpired = workspace.google_token_expires_at && new Date(workspace.google_token_expires_at) <= new Date();
  let accessToken = workspace.google_access_token;

  if (isExpired && workspace.google_refresh_token) {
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

  const drive = google.drive({ version: 'v3', auth: accessToken });

  try {
    // Ensure subfolders exist
    const subfolders = ['ACTIVE TENANTS', 'FORMER TENANTS', 'DAILY GUESTS', 'PAYMENT RECEIPTS'];
    const subfolderIds: Record<string, string> = {};

    for (const subfolder of subfolders) {
      const searchResponse = await drive.files.list({
        q: `name='${subfolder}' and '${folderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
        fields: 'files(id,name)',
      });

      if (searchResponse.data.files && searchResponse.data.files.length > 0) {
        subfolderIds[subfolder] = searchResponse.data.files[0].id!;
      } else {
        const createResponse = await drive.files.create({
          requestBody: {
            name: subfolder,
            mimeType: 'application/vnd.google-apps.folder',
            parents: [folderId],
          },
          fields: 'id',
        });
        subfolderIds[subfolder] = createResponse.data.id!;
      }
    }

    // Sync tenant documents
    let syncedCount = 0;
    let failedCount = 0;

    // Get tenants with documents that need syncing
    const { data: tenants } = await supabase
      .from('tenants')
      .select('id, full_name, tenant_number, photo_drive_file_id, photo_url, workspace_id')
      .eq('workspace_id', member.workspace_id)
      .eq('status', 'active')
      .not('photo_url', 'is', null);

    for (const tenant of tenants || []) {
      if (!tenant.photo_drive_file_id && tenant.photo_url) {
        try {
          // Upload tenant photo
          const photoResponse = await fetch(tenant.photo_url);
          const photoBlob = await photoResponse.blob();
          
          const fileName = `${tenant.tenant_number}_${tenant.full_name.replace(/\s+/g, '_')}_photo.jpg`;
          
          const media = {
            mimeType: 'image/jpeg',
            body: photoBlob,
          };

          const driveResponse = await drive.files.create({
            requestBody: {
              name: fileName,
              parents: [subfolderIds['ACTIVE TENANTS'] || folderId],
            },
            media,
            fields: 'id',
          });

          // Update tenant with drive file ID
          await supabase
            .from('tenants')
            .update({ photo_drive_file_id: driveResponse.data.id })
            .eq('id', tenant.id);

          // Log to google_drive_files
          await supabase
            .from('google_drive_files')
            .insert({
              workspace_id: member.workspace_id,
              entity_type: 'tenant',
              entity_id: tenant.id,
              drive_file_id: driveResponse.data.id!,
              drive_folder_id: subfolderIds['ACTIVE TENANTS'] || folderId,
              file_name: fileName,
              mime_type: 'image/jpeg',
              file_size: photoBlob.size,
              document_type: 'photo',
              is_private: true,
            });

          syncedCount++;
        } catch (error) {
          console.error(`Failed to sync photo for tenant ${tenant.id}:`, error);
          failedCount++;
        }
      }
    }

    // Get daily guests with documents
    const { data: guests } = await supabase
      .from('daily_guests')
      .select('id, full_name, guest_number, photo_drive_file_id, photo_url, id_document_drive_file_id, id_document_url, workspace_id')
      .eq('workspace_id', member.workspace_id)
      .eq('status', 'checked_in')
      .or('photo_url.not.is.null,id_document_url.not.is.null');

    for (const guest of guests || []) {
      const guestFolder = subfolderIds['DAILY GUESTS'] || folderId;
      
      // Sync photo
      if (!guest.photo_drive_file_id && guest.photo_url) {
        try {
          const photoResponse = await fetch(guest.photo_url);
          const photoBlob = await photoResponse.blob();
          const fileName = `${guest.guest_number}_${guest.full_name.replace(/\s+/g, '_')}_photo.jpg`;
          
          const driveResponse = await drive.files.create({
            requestBody: {
              name: fileName,
              parents: [guestFolder],
            },
            media: { mimeType: 'image/jpeg', body: photoBlob },
            fields: 'id',
          });

          await supabase
            .from('daily_guests')
            .update({ photo_drive_file_id: driveResponse.data.id })
            .eq('id', guest.id);

          await supabase
            .from('google_drive_files')
            .insert({
              workspace_id: member.workspace_id,
              entity_type: 'guest',
              entity_id: guest.id,
              drive_file_id: driveResponse.data.id!,
              drive_folder_id: guestFolder,
              file_name: fileName,
              mime_type: 'image/jpeg',
              file_size: photoBlob.size,
              document_type: 'photo',
              is_private: true,
            });

          syncedCount++;
        } catch (error) {
          console.error(`Failed to sync photo for guest ${guest.id}:`, error);
          failedCount++;
        }
      }

      // Sync ID document
      if (!guest.id_document_drive_file_id && guest.id_document_url) {
        try {
          const docResponse = await fetch(guest.id_document_url);
          const docBlob = await docResponse.blob();
          const fileName = `${guest.guest_number}_${guest.full_name.replace(/\s+/g, '_')}_id.pdf`;
          
          const driveResponse = await drive.files.create({
            requestBody: {
              name: fileName,
              parents: [guestFolder],
            },
            media: { mimeType: 'application/pdf', body: docBlob },
            fields: 'id',
          });

          await supabase
            .from('daily_guests')
            .update({ id_document_drive_file_id: driveResponse.data.id })
            .eq('id', guest.id);

          await supabase
            .from('google_drive_files')
            .insert({
              workspace_id: member.workspace_id,
              entity_type: 'guest',
              entity_id: guest.id,
              drive_file_id: driveResponse.data.id!,
              drive_folder_id: guestFolder,
              file_name: fileName,
              mime_type: 'application/pdf',
              file_size: docBlob.size,
              document_type: 'id_document',
              is_private: true,
            });

          syncedCount++;
        } catch (error) {
          console.error(`Failed to sync ID doc for guest ${guest.id}:`, error);
          failedCount++;
        }
      }
    }

    // Sync payment receipts
    const { data: payments } = await supabase
      .from('payments')
      .select('id, payment_number, receipt_drive_file_id, receipt_url, workspace_id')
      .eq('workspace_id', member.workspace_id)
      .eq('status', 'completed')
      .not('receipt_url', 'is', null)
      .is('receipt_drive_file_id', null);

    for (const payment of payments || []) {
      try {
        const receiptResponse = await fetch(payment.receipt_url);
        const receiptBlob = await receiptResponse.blob();
        const fileName = `${payment.payment_number}_receipt.pdf`;
        
        const driveResponse = await drive.files.create({
          requestBody: {
            name: fileName,
            parents: [subfolderIds['PAYMENT RECEIPTS'] || folderId],
          },
          media: { mimeType: 'application/pdf', body: receiptBlob },
          fields: 'id',
        });

        await supabase
          .from('payments')
          .update({ receipt_drive_file_id: driveResponse.data.id })
          .eq('id', payment.id);

        await supabase
          .from('google_drive_files')
          .insert({
            workspace_id: member.workspace_id,
            entity_type: 'payment',
            entity_id: payment.id,
            drive_file_id: driveResponse.data.id!,
            drive_folder_id: subfolderIds['PAYMENT RECEIPTS'] || folderId,
            file_name: fileName,
            mime_type: 'application/pdf',
            file_size: receiptBlob.size,
            document_type: 'receipt',
            is_private: true,
          });

        syncedCount++;
      } catch (error) {
        console.error(`Failed to sync receipt for payment ${payment.id}:`, error);
        failedCount++;
      }
    }

    return NextResponse.json({
      success: true,
      synced: syncedCount,
      failed: failedCount,
      message: `Synced ${syncedCount} files, ${failedCount} failed`,
    });
  } catch (error) {
    console.error('Sync error:', error);
    return NextResponse.json({ error: 'Sync failed' }, { status: 500 });
  }
}