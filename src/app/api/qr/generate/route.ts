import { createServerSupabaseClient } from '@/lib/supabase/server';
import { generateRegistrationQRCode, validateRegistrationUrl } from '@/lib/qr/generator';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get('slug');
  const format = searchParams.get('format') || 'png'; // png, svg, pdf

  if (!slug) {
    return NextResponse.json({ error: 'Workspace slug required' }, { status: 400 });
  }

  const supabase = createServerSupabaseClient();

  // Get workspace by slug
  const { data: workspace, error: workspaceError } = await supabase
    .from('pg_workspaces')
    .select('id, name, slug, qr_code_data, qr_code_image_url, settings')
    .eq('slug', slug)
    .eq('is_active', true)
    .single();

  if (workspaceError || !workspace) {
    return NextResponse.json({ error: 'Workspace not found' }, { status: 404 });
  }

  // Check if registration is enabled
  const allowRegistration = workspace.settings?.allow_registration !== false;
  if (!allowRegistration) {
    return NextResponse.json({ error: 'Registration is disabled for this workspace' }, { status: 403 });
  }

  // Get the base URL from environment or request
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 
    `${request.nextUrl.protocol}//${request.nextUrl.host}`;
  
  const registrationUrl = `${baseUrl}/register/${workspace.slug}`;

  // Validate URL
  if (!validateRegistrationUrl(registrationUrl)) {
    return NextResponse.json({ error: 'Invalid registration URL format' }, { status: 500 });
  }

  // If QR code already exists and matches, return cached version
  if (workspace.qr_code_data === registrationUrl && workspace.qr_code_image_url) {
    if (format === 'svg') {
      // Generate SVG on the fly for cached QR
      const { svg } = await generateRegistrationQRCode(registrationUrl);
      return new NextResponse(svg, {
        headers: {
          'Content-Type': 'image/svg+xml',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    }
    if (format === 'pdf') {
      // For PDF, we'd generate it - for now redirect to existing
      return NextResponse.json({ 
        qrUrl: workspace.qr_code_image_url,
        registrationUrl,
        format: 'cached'
      });
    }
    // Return cached PNG URL
    return NextResponse.json({
      qrUrl: workspace.qr_code_image_url,
      registrationUrl,
      format: 'cached'
    });
  }

  try {
    // Generate new QR code
    const qrResult = await generateRegistrationQRCode(registrationUrl, {
      width: 400,
      margin: 4,
      errorCorrectionLevel: 'H',
    });

    // In a real implementation, you'd upload the buffer to storage (Supabase Storage or Google Drive)
    // and update the workspace with the new URLs
    // For now, we'll return the data URL directly

    // Update workspace with new QR code data
    await supabase
      .from('pg_workspaces')
      .update({
        qr_code_data: registrationUrl,
        // qr_code_image_url: uploadedUrl, // Would be set after upload
      })
      .eq('id', workspace.id);

    if (format === 'svg') {
      return new NextResponse(qrResult.svg, {
        headers: {
          'Content-Type': 'image/svg+xml',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    }

    if (format === 'pdf') {
      // Generate PDF with QR code using @react-pdf/renderer
      // This would be implemented in a separate endpoint
      return NextResponse.json({
        message: 'PDF generation endpoint: /api/qr/pdf?slug=...',
        qrDataUrl: qrResult.dataUrl,
        registrationUrl,
      });
    }

    // Return PNG data URL
    return NextResponse.json({
      qrDataUrl: qrResult.dataUrl,
      registrationUrl,
      qrCodeData: registrationUrl,
    });
  } catch (error) {
    console.error('QR code generation error:', error);
    return NextResponse.json({ error: 'Failed to generate QR code' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const supabase = createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { slug, regenerate } = body;

  if (!slug) {
    return NextResponse.json({ error: 'Workspace slug required' }, { status: 400 });
  }

  // Verify user owns this workspace or is super admin
  const { data: workspace } = await supabase
    .from('pg_workspaces')
    .select('id, owner_id, slug, settings')
    .eq('slug', slug)
    .single();

  if (!workspace) {
    return NextResponse.json({ error: 'Workspace not found' }, { status: 404 });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  const isOwner = workspace.owner_id === user.id;
  const isSuperAdmin = profile?.role === 'super_admin';

  if (!isOwner && !isSuperAdmin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // Check if registration is enabled
  const allowRegistration = workspace.settings?.allow_registration !== false;
  if (!allowRegistration && !regenerate) {
    return NextResponse.json({ error: 'Registration is disabled for this workspace' }, { status: 403 });
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 
    `${request.nextUrl.protocol}//${request.nextUrl.host}`;
  const registrationUrl = `${baseUrl}/register/${workspace.slug}`;

  try {
    const qrResult = await generateRegistrationQRCode(registrationUrl, {
      width: 400,
      margin: 4,
      errorCorrectionLevel: 'H',
    });

    // In production, upload buffer to Supabase Storage or Google Drive
    // For now, return the data URL
    
    // Update workspace
    await supabase
      .from('pg_workspaces')
      .update({
        qr_code_data: registrationUrl,
        // qr_code_image_url: uploadedUrl,
      })
      .eq('id', workspace.id);

    return NextResponse.json({
      success: true,
      qrDataUrl: qrResult.dataUrl,
      qrSvg: qrResult.svg,
      registrationUrl,
    });
  } catch (error) {
    console.error('QR code generation error:', error);
    return NextResponse.json({ error: 'Failed to generate QR code' }, { status: 500 });
  }
}