import React from 'react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { generateRegistrationQRCode } from '@/lib/qr/generator';
import { Document, Page, Text, View, Image, StyleSheet, pdf } from '@react-pdf/renderer';

// React-PDF styles
const styles = StyleSheet.create({
  page: {
    flexDirection: 'column',
    backgroundColor: '#FFFFFF',
    padding: 40,
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 30,
  },
  logo: {
    width: 60,
    height: 60,
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 20,
  },
  logoText: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: 'bold',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#111827',
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },
  qrContainer: {
    alignItems: 'center',
    marginVertical: 30,
  },
  qrCode: {
    width: 250,
    height: 250,
  },
  qrLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 10,
    textAlign: 'center',
  },
  infoBox: {
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 20,
    marginTop: 20,
    width: '100%',
    maxWidth: 400,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  infoLabel: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 12,
    color: '#111827',
    fontFamily: 'Courier',
  },
  footer: {
    marginTop: 40,
    fontSize: 10,
    color: '#9CA3AF',
    textAlign: 'center',
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    marginVertical: 20,
    width: '100%',
  },
});

// PDF Document Component
const QRCodePDF = ({ 
  pgName, 
  registrationUrl, 
  qrCodeDataUrl,
  slug,
}: {
  pgName: string;
  registrationUrl: string;
  qrCodeDataUrl: string;
  slug: string;
}) => {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>PG</Text>
          </View>
          <View>
            <Text style={styles.title}>{pgName}</Text>
            <Text style={styles.subtitle}>PG Registration QR Code</Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.qrContainer}>
          <Image src={qrCodeDataUrl} style={styles.qrCode} />
          <Text style={styles.qrLabel}>
            Scan to register at {pgName}
          </Text>
        </View>

        <View style={styles.infoBox}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>PG Name</Text>
            <Text style={styles.infoValue}>{pgName}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Registration URL</Text>
            <Text style={styles.infoValue}>{registrationUrl}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Unique Code</Text>
            <Text style={styles.infoValue}>{slug.toUpperCase()}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Generated</Text>
            <Text style={styles.infoValue}>{new Date().toLocaleDateString('en-IN', { 
              day: 'numeric', 
              month: 'long', 
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })}</Text>
          </View>
        </View>

        <View style={styles.divider} />

        <Text style={styles.footer}>
          PG-CRM - Professional PG Management System | This QR code is for registration purposes only
        </Text>
      </Page>
    </Document>
  );
};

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
    .select('id, name, slug, settings')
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

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 
    `${request.nextUrl.protocol}//${request.nextUrl.host}`;
  const registrationUrl = `${baseUrl}/register/${workspace.slug}`;

  try {
    // Generate QR code
    const qrResult = await generateRegistrationQRCode(registrationUrl, {
      width: 400,
      margin: 4,
      errorCorrectionLevel: 'H',
    });

    // Generate PDF using @react-pdf/renderer
    const pdfBuffer = await pdf(
      React.createElement(QRCodePDF, {
        pgName: workspace.name,
        registrationUrl,
        qrCodeDataUrl: qrResult.dataUrl,
        slug: workspace.slug,
      })
    ).toBuffer();

    return new NextResponse(pdfBuffer, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${workspace.slug}-qr-code.pdf"`,
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch (error) {
    console.error('PDF generation error:', error);
    return NextResponse.json({ error: 'Failed to generate PDF' }, { status: 500 });
  }
}