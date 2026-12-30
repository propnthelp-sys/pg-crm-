'use server';

import { createServerSupabaseClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

// =============================================================================
// Validation Schemas
// =============================================================================

const paymentSchema = z.object({
  tenant_id: z.string().uuid().optional().nullable(),
  guest_id: z.string().uuid().optional().nullable(),
  type: z.enum(['monthly_rent', 'daily_charge', 'deposit', 'advance', 'other']),
  amount: z.number().positive('Amount must be positive'),
  status: z.enum(['pending', 'completed', 'failed', 'refunded', 'partial']).default('completed'),
  payment_date: z.string().refine(d => !isNaN(Date.parse(d)), 'Invalid date'),
  payment_method: z.string().max(50).optional(),
  transaction_id: z.string().max(100).optional(),
  reference: z.string().max(200).optional(),
  notes: z.string().max(1000).optional(),
  receipt_url: z.string().url().optional().nullable(),
  receipt_drive_file_id: z.string().optional().nullable(),
}).refine(data => data.tenant_id || data.guest_id, 'Either tenant_id or guest_id required');

const paymentUpdateSchema = paymentSchema.partial().extend({
  id: z.string().uuid(),
});

// =============================================================================
// Helper
// =============================================================================

async function requirePaymentPermission(action: 'read' | 'write'): Promise<string> {
  const supabase = createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Unauthorized');

  const { data: member } = await supabase
    .from('pg_workspace_members')
    .select('workspace_id, role, permissions')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .single();

  if (!member) throw new Error('No workspace access');

  const hasPermission = member.role === 'owner' || member.permissions?.can_manage_payments;
  if (!hasPermission) throw new Error('Permission denied');

  return member.workspace_id;
}

// =============================================================================
// Payment Actions
// =============================================================================

export async function getPayments(params?: {
  tenant_id?: string;
  guest_id?: string;
  type?: string;
  status?: string;
  start_date?: string;
  end_date?: string;
  page?: number;
  limit?: number;
}) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requirePaymentPermission('read');

  let query = supabase
    .from('payments')
    .select(`
      *,
      tenant:tenant_id (id, full_name, tenant_number, room_id, bed_id),
      guest:guest_id (id, full_name, guest_number, room_id, bed_id),
      received_by_profile:profiles!received_by (full_name)
    `)
    .eq('workspace_id', workspaceId)
    .order('payment_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (params?.tenant_id) query = query.eq('tenant_id', params.tenant_id);
  if (params?.guest_id) query = query.eq('guest_id', params.guest_id);
  if (params?.type && params.type !== 'all') query = query.eq('type', params.type);
  if (params?.status && params.status !== 'all') query = query.eq('status', params.status);
  if (params?.start_date) query = query.gte('payment_date', params.start_date);
  if (params?.end_date) query = query.lte('payment_date', params.end_date);

  const page = params?.page || 1;
  const limit = params?.limit || 20;
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  query = query.range(from, to);

  const { data, error, count } = await query;

  if (error) return { error: error.message };
  return { payments: data, total: count || 0, page, limit };
}

export async function getPaymentById(id: string) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requirePaymentPermission('read');

  const { data, error } = await supabase
    .from('payments')
    .select(`
      *,
      tenant:tenant_id (id, full_name, tenant_number),
      guest:guest_id (id, full_name, guest_number),
      received_by_profile:profiles!received_by (full_name, email)
    `)
    .eq('id', id)
    .eq('workspace_id', workspaceId)
    .single();

  if (error) return { error: error.message };
  return { payment: data };
}

export async function createPayment(formData: FormData) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requirePaymentPermission('write');

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized' };

  const rawData = {
    tenant_id: formData.get('tenant_id') as string || null,
    guest_id: formData.get('guest_id') as string || null,
    type: formData.get('type') as string,
    amount: parseFloat(formData.get('amount') as string),
    status: formData.get('status') as string || 'completed',
    payment_date: formData.get('payment_date') as string,
    payment_method: formData.get('payment_method') as string || undefined,
    transaction_id: formData.get('transaction_id') as string || undefined,
    reference: formData.get('reference') as string || undefined,
    notes: formData.get('notes') as string || undefined,
    receipt_url: formData.get('receipt_url') as string || null,
    receipt_drive_file_id: formData.get('receipt_drive_file_id') as string || null,
  };

  const validated = paymentSchema.safeParse(rawData);
  if (!validated.success) return { error: validated.error.errors[0].message };

  const data = validated.data;

  // Generate payment number
  const { data: maxPayment } = await supabase
    .from('payments')
    .select('payment_number')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  let nextNum = 1;
  if (maxPayment?.payment_number) {
    const match = maxPayment.payment_number.match(/PAY-(\d+)/);
    if (match) nextNum = parseInt(match[1]) + 1;
  }
  const payment_number = `PAY-${String(nextNum).padStart(6, '0')}`;

  // Create payment
  const { data: payment, error } = await supabase
    .from('payments')
    .insert({
      workspace_id: workspaceId,
      payment_number,
      ...data,
      received_by: user.id,
    })
    .select()
    .single();

  if (error) return { error: error.message };

  // Update tenant/guest payment status if needed
  if (data.tenant_id && data.type === 'monthly_rent') {
    await updateTenantPaymentStatus(supabase, workspaceId, data.tenant_id);
  }

  revalidatePath('/dashboard/payments');
  if (data.tenant_id) revalidatePath(`/dashboard/tenants/${data.tenant_id}`);
  if (data.guest_id) revalidatePath(`/dashboard/daily-guests`);
  return { success: true, payment };
}

async function updateTenantPaymentStatus(supabase: any, workspaceId: string, tenantId: string) {
  const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM

  const { data: payments } = await supabase
    .from('payments')
    .select('amount')
    .eq('workspace_id', workspaceId)
    .eq('tenant_id', tenantId)
    .eq('type', 'monthly_rent')
    .eq('status', 'completed')
    .gte('payment_date', `${currentMonth}-01`);

  const totalPaid = payments?.reduce((sum: number, p: any) => sum + Number(p.amount), 0) || 0;

  const { data: tenant } = await supabase
    .from('tenants')
    .select('monthly_rent, advance_paid')
    .eq('id', tenantId)
    .single();

  if (tenant) {
    const due = (tenant.monthly_rent || 0) - (tenant.advance_paid || 0);
    const status = totalPaid >= due ? 'completed' : totalPaid > 0 ? 'partial' : 'pending';
    
    await supabase
      .from('tenants')
      .update({ 
        // Could add a payment_status field to tenants table if needed
      })
      .eq('id', tenantId);
  }
}

export async function updatePayment(formData: FormData) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requirePaymentPermission('write');

  const id = formData.get('id') as string;
  if (!id) return { error: 'Payment ID required' };

  const rawData = {
    id,
    type: formData.get('type') as string,
    amount: parseFloat(formData.get('amount') as string),
    status: formData.get('status') as string,
    payment_date: formData.get('payment_date') as string,
    payment_method: formData.get('payment_method') as string || undefined,
    transaction_id: formData.get('transaction_id') as string || undefined,
    reference: formData.get('reference') as string || undefined,
    notes: formData.get('notes') as string || undefined,
    receipt_url: formData.get('receipt_url') as string || null,
    receipt_drive_file_id: formData.get('receipt_drive_file_id') as string || null,
  };

  const validated = paymentUpdateSchema.safeParse(rawData);
  if (!validated.success) return { error: validated.error.errors[0].message };

  const { id: _, ...updateData } = validated.data;

  const { error } = await supabase
    .from('payments')
    .update(updateData)
    .eq('id', id)
    .eq('workspace_id', workspaceId);

  if (error) return { error: error.message };

  revalidatePath('/dashboard/payments');
  return { success: true };
}

export async function deletePayment(id: string) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requirePaymentPermission('write');

  const { error } = await supabase
    .from('payments')
    .delete()
    .eq('id', id)
    .eq('workspace_id', workspaceId);

  if (error) return { error: error.message };

  revalidatePath('/dashboard/payments');
  return { success: true };
}

export async function getPendingRent(workspaceId?: string) {
  const supabase = createServerSupabaseClient();
  const targetWorkspaceId = workspaceId || await requirePaymentPermission('read');

  const currentMonth = new Date().toISOString().slice(0, 7);
  const dueDay = 1; // Could be fetched from workspace settings

  // Get all active tenants
  const { data: tenants } = await supabase
    .from('tenants')
    .select(`
      id, full_name, tenant_number, phone, monthly_rent, deposit_amount, advance_paid, rent_due_day,
      room:room_id (number),
      bed:bed_id (number)
    `)
    .eq('workspace_id', targetWorkspaceId)
    .eq('status', 'active');

  if (!tenants) return { pending: [] };

  // Get payments for current month
  const tenantIds = tenants.map(t => t.id);
  const { data: payments } = await supabase
    .from('payments')
    .select('tenant_id, amount, status')
    .in('tenant_id', tenantIds)
    .eq('type', 'monthly_rent')
    .eq('workspace_id', targetWorkspaceId)
    .gte('payment_date', `${currentMonth}-01`);

  const paymentMap = new Map();
  payments?.forEach(p => {
    const existing = paymentMap.get(p.tenant_id) || { paid: 0, status: 'pending' };
    if (p.status === 'completed') existing.paid += Number(p.amount);
    if (p.status === 'partial') existing.paid += Number(p.amount);
    paymentMap.set(p.tenant_id, existing);
  });

  const pending = tenants.map(tenant => {
    const paymentInfo = paymentMap.get(tenant.id) || { paid: 0, status: 'pending' };
    const due = (tenant.monthly_rent || 0) - (tenant.advance_paid || 0);
    const remaining = due - paymentInfo.paid;
    
    return {
      ...tenant,
      due_amount: due,
      paid_amount: paymentInfo.paid,
      remaining_amount: Math.max(0, remaining),
      payment_status: remaining <= 0 ? 'completed' : paymentInfo.paid > 0 ? 'partial' : 'pending',
      is_overdue: remaining > 0 && new Date().getDate() > (tenant.rent_due_day || dueDay) + 5, // 5 day grace
    };
  }).filter(t => t.remaining_amount > 0);

  return { pending };
}

export async function getRevenueReport(params?: {
  start_date?: string;
  end_date?: string;
}) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requirePaymentPermission('read');

  let query = supabase
    .from('payments')
    .select('type, amount, status, payment_date')
    .eq('workspace_id', workspaceId)
    .eq('status', 'completed');

  if (params?.start_date) query = query.gte('payment_date', params.start_date);
  if (params?.end_date) query = query.lte('payment_date', params.end_date);

  const { data, error } = await query;

  if (error) return { error: error.message };

  const report = {
    monthly_rent: 0,
    daily_charge: 0,
    deposit: 0,
    advance: 0,
    other: 0,
    total: 0,
    by_month: {} as Record<string, { monthly_rent: number; daily_charge: number; total: number }>,
  };

  data?.forEach(p => {
    const amount = Number(p.amount);
    report[p.type as keyof typeof report] = (report[p.type as keyof typeof report] as number) + amount;
    report.total += amount;

    const month = p.payment_date.slice(0, 7); // YYYY-MM
    if (!report.by_month[month]) {
      report.by_month[month] = { monthly_rent: 0, daily_charge: 0, total: 0 };
    }
    report.by_month[month][p.type as keyof typeof report.by_month[string]] = 
      (report.by_month[month][p.type as keyof typeof report.by_month[string]] as number) + amount;
    report.by_month[month].total += amount;
  });

  return { report };
}