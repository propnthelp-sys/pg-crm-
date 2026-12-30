import React from 'react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { Document, Page, Text, View, StyleSheet, pdf } from '@react-pdf/renderer';

// Styles for PDF receipt
const styles = StyleSheet.create({
  page: {
    flexDirection: 'column',
    backgroundColor: '#FFFFFF',
    padding: 40,
    fontFamily: 'Helvetica',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 30,
    borderBottomWidth: 2,
    borderBottomColor: '#3B82F6',
    paddingBottom: 20,
  },
  logoSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    width: 50,
    height: 50,
    backgroundColor: '#3B82F6',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  logoText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
  },
  pgName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
  },
  pgSubtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  receiptTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#3B82F6',
    textAlign: 'right',
  },
  receiptNumber: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'right',
    marginTop: 4,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    marginVertical: 20,
    width: '100%',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#374151',
    marginBottom: 12,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 20,
    marginBottom: 20,
  },
  infoItem: {
    flex: 1,
    minWidth: 150,
  },
  infoLabel: {
    fontSize: 10,
    color: '#6B7280',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 12,
    color: '#111827',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    padding: 12,
    borderRadius: 6,
    marginBottom: 8,
    fontWeight: 'bold',
    fontSize: 11,
    color: '#374151',
  },
  tableRow: {
    flexDirection: 'row',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    fontSize: 11,
  },
  tableCell: {
    flex: 1,
    color: '#374151',
  },
  tableCellRight: {
    flex: 1,
    textAlign: 'right',
    color: '#374151',
  },
  totalRow: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 6,
    fontWeight: 'bold',
  },
  totalLabel: {
    flex: 1,
    fontSize: 12,
    color: '#111827',
  },
  totalValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 12,
    color: '#111827',
  },
  grandTotalRow: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#3B82F6',
    borderRadius: 6,
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  grandTotalLabel: {
    flex: 1,
    fontSize: 14,
  },
  grandTotalValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 14,
  },
  footer: {
    marginTop: 40,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    textAlign: 'center',
  },
  footerText: {
    fontSize: 10,
    color: '#9CA3AF',
    marginBottom: 4,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    fontSize: 10,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  statusCompleted: {
    backgroundColor: '#D1FAE5',
    color: '#065F46',
  },
  statusPending: {
    backgroundColor: '#FEF3C7',
    color: '#92400E',
  },
  statusPartial: {
    backgroundColor: '#DBEAFE',
    color: '#1E40AF',
  },
  qrSection: {
    alignItems: 'center',
    marginTop: 30,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  qrCode: {
    width: 100,
    height: 100,
  },
  qrLabel: {
    fontSize: 10,
    color: '#9CA3AF',
    marginTop: 8,
    textAlign: 'center',
  },
});

// Receipt PDF Component
const ReceiptPDF = ({ 
  payment,
  tenant,
  guest,
  pgName,
  pgAddress,
}: {
  payment: any;
  tenant: any;
  guest: any;
  pgName: string;
  pgAddress: string;
}) => {
  const isTenant = !!tenant;
  const customerName = isTenant ? tenant.full_name : guest?.full_name;
  const customerPhone = isTenant ? tenant.phone : guest?.phone;
  const customerNumber = isTenant ? tenant.tenant_number : guest?.guest_number;
  const roomInfo = isTenant 
    ? (tenant.room?.number ? `Room ${tenant.room.number}${tenant.bed?.number ? `, Bed ${tenant.bed.number}` : ''}` : 'N/A')
    : (guest?.room?.number ? `Room ${guest.room.number}${guest.bed?.number ? `, Bed ${guest.bed.number}` : ''}` : 'N/A');

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return styles.statusCompleted;
      case 'pending': return styles.statusPending;
      case 'partial': return styles.statusPartial;
      default: return styles.statusPending;
    }
  };

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoSection}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>PG</Text>
            </View>
            <View>
              <Text style={styles.pgName}>{pgName}</Text>
              <Text style={styles.pgSubtitle}>{pgAddress || 'PG Management System'}</Text>
            </View>
          </View>
          <View>
            <Text style={styles.receiptTitle}>RECEIPT</Text>
            <Text style={styles.receiptNumber}>{payment.payment_number}</Text>
          </View>
        </View>

        <View style={styles.divider} />

        {/* Customer Info */}
        <Text style={styles.sectionTitle}>CUSTOMER DETAILS</Text>
        <View style={styles.infoGrid}>
          <View style={styles.infoItem}>
            <Text style={styles.infoLabel}>Name</Text>
            <Text style={styles.infoValue}>{customerName}</Text>
          </View>
          <View style={styles.infoItem}>
            <Text style={styles.infoLabel}>Phone</Text>
            <Text style={styles.infoValue}>{customerPhone}</Text>
          </View>
          <View style={styles.infoItem}>
            <Text style={styles.infoLabel}>Customer #</Text>
            <Text style={styles.infoValue}>{customerNumber}</Text>
          </View>
          <View style={styles.infoItem}>
            <Text style={styles.infoLabel}>Room/Bed</Text>
            <Text style={styles.infoValue}>{roomInfo}</Text>
          </View>
        </View>

        {/* Payment Info */}
        <Text style={styles.sectionTitle}>PAYMENT DETAILS</Text>
        <View style={styles.infoGrid}>
          <View style={styles.infoItem}>
            <Text style={styles.infoLabel}>Receipt #</Text>
            <Text style={styles.infoValue}>{payment.payment_number}</Text>
          </View>
          <View style={styles.infoItem}>
            <Text style={styles.infoLabel}>Date</Text>
            <Text style={styles.infoValue}>{formatDate(payment.payment_date)}</Text>
          </View>
          <View style={styles.infoItem}>
            <Text style={styles.infoLabel}>Type</Text>
            <Text style={styles.infoValue}>{payment.type.replace('_', ' ').toUpperCase()}</Text>
          </View>
          <View style={styles.infoItem}>
            <Text style={styles.infoLabel}>Method</Text>
            <Text style={styles.infoValue}>{payment.payment_method || 'N/A'}</Text>
          </View>
          <View style={styles.infoItem}>
            <Text style={styles.infoLabel}>Reference</Text>
            <Text style={styles.infoValue}>{payment.reference || payment.transaction_id || 'N/A'}</Text>
          </View>
          <View style={styles.infoItem}>
            <Text style={styles.infoLabel}>Status</Text>
            <Text style={[styles.infoValue, getStatusColor(payment.status)]}>
              {payment.status.toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Payment Breakdown */}
        <Text style={styles.sectionTitle}>PAYMENT BREAKDOWN</Text>
        
        {/* Table Header */}
        <View style={styles.tableHeader}>
          <Text style={[styles.tableCell, { flex: 3 }]}>Description</Text>
          <Text style={[styles.tableCell, { flex: 1, textAlign: 'center' }]}>Qty</Text>
          <Text style={[styles.tableCell, { flex: 1, textAlign: 'right' }]}>Rate</Text>
          <Text style={[styles.tableCell, { flex: 1, textAlign: 'right' }]}>Amount</Text>
        </View>

        {/* Payment Row */}
        <View style={styles.tableRow}>
          <Text style={[styles.tableCell, { flex: 3 }]}>{payment.type === 'monthly_rent' ? 'Monthly Rent' : payment.type === 'daily_charge' ? 'Daily Stay Charges' : payment.type.replace('_', ' ')}</Text>
          <Text style={[styles.tableCell, { flex: 1, textAlign: 'center' }]}>1</Text>
          <Text style={[styles.tableCell, { flex: 1, textAlign: 'right' }]}>{formatCurrency(payment.amount)}</Text>
          <Text style={[styles.tableCell, { flex: 1, textAlign: 'right' }]}>{formatCurrency(payment.amount)}</Text>
        </View>

        {/* Total */}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Subtotal</Text>
          <Text style={styles.totalValue}>{formatCurrency(payment.amount)}</Text>
        </View>

        {/* Grand Total */}
        <View style={styles.grandTotalRow}>
          <Text style={styles.grandTotalLabel}>TOTAL PAID</Text>
          <Text style={styles.grandTotalValue}>{formatCurrency(payment.amount)}</Text>
        </View>

        <View style={styles.divider} />

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Thank you for your payment! This receipt is generated electronically.
          </Text>
          <Text style={styles.footerText}>
            Generated on {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
          </Text>
          <Text style={styles.footerText}>
            {pgName} | PG Management System | PG-CRM
          </Text>
        </View>
      </Page>
    </Document>
  );
};

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const paymentId = searchParams.get('payment_id');

  if (!paymentId) {
    return NextResponse.json({ error: 'Payment ID required' }, { status: 400 });
  }

  const supabase = createServerSupabaseClient();

  // Get payment with related data
  const { data: payment, error } = await supabase
    .from('payments')
    .select(`
      *,
      tenant:tenant_id (id, full_name, tenant_number, phone, room_id, bed_id),
      guest:guest_id (id, full_name, guest_number, phone, room_id, bed_id),
      workspace:workspace_id (name, address, city, state, pincode)
    `)
    .eq('id', paymentId)
    .single();

  if (error || !payment) {
    return NextResponse.json({ error: 'Payment not found' }, { status: 404 });
  }

  // Fetch related room/bed details if needed
  let tenant = null;
  let guest = null;

  if (payment.tenant_id && payment.tenant) {
    const { data: tenantData } = await supabase
      .from('tenants')
      .select('id, full_name, tenant_number, phone, room:room_id (number), bed:bed_id (number)')
      .eq('id', payment.tenant_id)
      .single();
    tenant = tenantData;
  }

  if (payment.guest_id && payment.guest) {
    const { data: guestData } = await supabase
      .from('daily_guests')
      .select('id, full_name, guest_number, phone, room:room_id (number), bed:bed_id (number)')
      .eq('id', payment.guest_id)
      .single();
    guest = guestData;
  }

  const pgName = payment.workspace?.name || 'PG-CRM';
  const pgAddress = payment.workspace?.address ? 
    `${payment.workspace.address}, ${payment.workspace.city}, ${payment.workspace.state} ${payment.workspace.pincode}` 
    : '';

  try {
    // Generate PDF using @react-pdf/renderer
    const pdfBuffer = await pdf(
      React.createElement(ReceiptPDF, {
        payment,
        tenant,
        guest,
        pgName,
        pgAddress,
      })
    ).toBuffer();

    return new NextResponse(pdfBuffer, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="receipt-${payment.payment_number}.pdf"`,
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch (error) {
    console.error('PDF generation error:', error);
    return NextResponse.json({ error: 'Failed to generate PDF receipt' }, { status: 500 });
  }
}