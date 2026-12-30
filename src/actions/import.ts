'use server';

import { createServerSupabaseClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

// =============================================================================
// Validation Schemas
// =============================================================================

const importTenantSchema = z.object({
  tenant_number: z.string().optional(),
  full_name: z.string().min(2, 'Name required'),
  phone: z.string().min(10, 'Valid phone required'),
  email: z.string().email().optional().or(z.literal('')),
  permanent_address: z.string().optional(),
  emergency_contact_name: z.string().optional(),
  emergency_contact_phone: z.string().optional(),
  emergency_contact_relation: z.string().optional(),
  joining_date: z.string().refine(d => !isNaN(Date.parse(d)), 'Invalid joining date'),
  historical_join_date: z.string().refine(d => !isNaN(Date.parse(d)), 'Invalid historical date').optional(),
  room_number: z.string().optional(),
  floor_number: z.string().optional(),
  building_code: z.string().optional(),
  bed_number: z.string().optional(),
  monthly_rent: z.number().min(0).default(0),
  deposit_amount: z.number().min(0).default(0),
  advance_paid: z.number().min(0).default(0),
  rent_due_day: z.number().int().min(1).max(28).default(1),
  status: z.enum(['active', 'inactive', 'checked_out']).default('active'),
  notes: z.string().optional(),
});

const importResultSchema = z.object({
  success: z.array(z.object({
    row: z.number(),
    tenant_number: z.string(),
    message: z.string(),
  })),
  errors: z.array(z.object({
    row: z.number(),
    field: z.string().optional(),
    message: z.string(),
    data: z.record(z.unknown()).optional(),
  })),
  duplicates: z.array(z.object({
    row: z.number(),
    phone: z.string(),
    existing_tenant_number: z.string(),
  })),
});

// =============================================================================
// Helper
// =============================================================================

async function requireImportPermission(): Promise<string> {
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
  if (member.role !== 'owner' && !member.permissions?.can_manage_tenants) {
    throw new Error('Permission denied');
  }

  return member.workspace_id;
}

// =============================================================================
// Import Actions
// =============================================================================

export async function validateImportData(formData: FormData) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireImportPermission();

  const file = formData.get('file') as File;
  if (!file) return { error: 'No file provided' };

  const content = await file.text();
  const lines = content.trim().split('\n');
  if (lines.length < 2) return { error: 'File must have header and at least one data row' };

  // Parse CSV
  const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
  const requiredHeaders = ['full_name', 'phone', 'joining_date'];
  const missingHeaders = requiredHeaders.filter(h => !headers.includes(h));
  
  if (missingHeaders.length > 0) {
    return { error: `Missing required columns: ${missingHeaders.join(', ')}` };
  }

  const results = {
    success: [] as Array<{ row: number; tenant_number: string; message: string }>,
    errors: [] as Array<{ row: number; field?: string; message: string; data?: Record<string, unknown> }>,
    duplicates: [] as Array<{ row: number; phone: string; existing_tenant_number: string }>,
    preview: [] as Array<Record<string, unknown>>,
  };

  // Get existing phones for duplicate check
  const { data: existingTenants } = await supabase
    .from('tenants')
    .select('tenant_number, phone')
    .eq('workspace_id', workspaceId);

  const phoneMap = new Map(existingTenants?.map(t => [t.phone, t.tenant_number]) || []);

  // Get buildings, floors, rooms, beds for mapping
  const { data: buildings } = await supabase
    .from('buildings')
    .select('id, code')
    .eq('workspace_id', workspaceId);

  const { data: floors } = await supabase
    .from('floors')
    .select('id, number, building_id')
    .eq('workspace_id', workspaceId);

  const { data: rooms } = await supabase
    .from('rooms')
    .select('id, number, floor_id')
    .eq('workspace_id', workspaceId);

  const { data: beds } = await supabase
    .from('beds')
    .select('id, number, room_id')
    .eq('workspace_id', workspaceId);

  // Generate next tenant number
  const { data: maxTenant } = await supabase
    .from('tenants')
    .select('tenant_number')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  let nextNum = 1;
  if (maxTenant?.tenant_number) {
    const match = maxTenant.tenant_number.match(/TN-(\d+)/);
    if (match) nextNum = parseInt(match[1]) + 1;
  }

  for (let i = 1; i < lines.length; i++) {
    const rowNum = i + 1;
    const values = lines[i].split(',').map(v => v.trim());
    if (values.length !== headers.length) {
      results.errors.push({ row: rowNum, message: 'Column count mismatch', data: { values } });
      continue;
    }

    const rowData: Record<string, unknown> = {};
    headers.forEach((h, idx) => { rowData[h] = values[idx]; });

    // Validate
    const validated = importTenantSchema.safeParse(rowData);
    if (!validated.success) {
      results.errors.push({
        row: rowNum,
        field: validated.error.errors[0].path.join('.'),
        message: validated.error.errors[0].message,
        data: rowData,
      });
      continue;
    }

    const data = validated.data;

    // Check for duplicate phone in import
    if (phoneMap.has(data.phone)) {
      results.duplicates.push({
        row: rowNum,
        phone: data.phone,
        existing_tenant_number: phoneMap.get(data.phone)!,
      });
      continue;
    }

    // Check for duplicate phone in same import (subsequent rows)
    const duplicateInImport = results.success.find(s => 
      lines[s.row - 1].split(',')[headers.indexOf('phone')].trim() === data.phone
    );
    if (duplicateInImport) {
      results.duplicates.push({
        row: rowNum,
        phone: data.phone,
        existing_tenant_number: `Row ${duplicateInImport.row} (in this import)`,
      });
      continue;
    }

    // Resolve room/bed
    let room_id: string | null = null;
    let bed_id: string | null = null;

    if (data.building_code && data.floor_number && data.room_number) {
      const building = buildings?.find(b => b.code === data.building_code);
      if (building) {
        const floor = floors?.find(f => f.building_id === building.id && f.number === parseInt(data.floor_number));
        if (floor) {
          const room = rooms?.find(r => r.floor_id === floor.id && r.number === data.room_number);
          if (room) {
            room_id = room.id;
            if (data.bed_number) {
              const bed = beds?.find(b => b.room_id === room.id && b.number === data.bed_number);
              if (bed) bed_id = bed.id;
            }
          }
        }
      }
    }

    // Check bed availability
    if (bed_id) {
      const bed = beds?.find(b => b.id === bed_id);
      if (bed?.is_occupied) {
        results.errors.push({ row: rowNum, message: 'Bed is already occupied', data });
        continue;
      }
    }

    // Assign tenant number
    const tenant_number = data.tenant_number || `TN-${String(nextNum).padStart(6, '0')}`;
    nextNum++;

    results.success.push({ row: rowNum, tenant_number, message: 'Ready to import' });
    phoneMap.set(data.phone, tenant_number);
    results.preview.push({ ...data, tenant_number, room_id, bed_id, is_historical: true });
  }

  return { results };
}

export async function executeImport(formData: FormData) {
  const supabase = createServerSupabaseClient();
  const workspaceId = await requireImportPermission();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized' };

  const previewData = JSON.parse(formData.get('preview') as string);
  if (!Array.isArray(previewData) || previewData.length === 0) {
    return { error: 'No valid data to import' };
  }

  const results = {
    success: 0,
    failed: 0,
    errors: [] as string[],
  };

  for (const row of previewData) {
    try {
      // Double-check bed availability
      if (row.bed_id) {
        const { data: bed } = await supabase
          .from('beds')
          .select('is_occupied')
          .eq('id', row.bed_id)
          .eq('workspace_id', workspaceId)
          .single();

        if (bed?.is_occupied) {
          results.failed++;
          results.errors.push(`Row ${row.row}: Bed ${row.bed_number} is now occupied`);
          continue;
        }
      }

      // Create tenant
      const { data: tenant, error } = await supabase
        .from('tenants')
        .insert({
          workspace_id: workspaceId,
          tenant_number: row.tenant_number,
          full_name: row.full_name,
          phone: row.phone,
          email: row.email || null,
          permanent_address: row.permanent_address || null,
          emergency_contact_name: row.emergency_contact_name || null,
          emergency_contact_phone: row.emergency_contact_phone || null,
          emergency_contact_relation: row.emergency_contact_relation || null,
          joining_date: row.joining_date,
          checkout_date: row.status === 'checked_out' ? new Date().toISOString().split('T')[0] : null,
          room_id: row.room_id,
          bed_id: row.bed_id,
          monthly_rent: row.monthly_rent,
          deposit_amount: row.deposit_amount,
          advance_paid: row.advance_paid,
          rent_due_day: row.rent_due_day,
          status: row.status,
          is_historical: true,
          historical_join_date: row.historical_join_date || row.joining_date,
          notes: row.notes || null,
          created_by: user.id,
        })
        .select()
        .single();

      if (error) throw error;

      // Update bed occupancy
      if (row.bed_id) {
        await supabase
          .from('beds')
          .update({ is_occupied: true, current_tenant_id: tenant.id })
          .eq('id', row.bed_id);
      }

      results.success++;
    } catch (err) {
      results.failed++;
      results.errors.push(`Row ${row.row}: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
  }

  revalidatePath('/dashboard/tenants');
  revalidatePath('/dashboard/rooms');

  return { 
    success: true, 
    imported: results.success, 
    failed: results.failed, 
    errors: results.errors 
  };
}

export async function downloadImportTemplate() {
  const headers = [
    'tenant_number',
    'full_name',
    'phone',
    'email',
    'permanent_address',
    'emergency_contact_name',
    'emergency_contact_phone',
    'emergency_contact_relation',
    'joining_date',
    'historical_join_date',
    'building_code',
    'floor_number',
    'room_number',
    'bed_number',
    'monthly_rent',
    'deposit_amount',
    'advance_paid',
    'rent_due_day',
    'status',
    'notes',
  ];

  const sampleRow = [
    'TN-000001',
    'John Doe',
    '+91 98765 43210',
    'john@example.com',
    '123 Main St, City',
    'Jane Doe',
    '+91 98765 43211',
    'Mother',
    '2024-01-15',
    '2023-06-01',
    'A',
    '1',
    '101',
    '1',
    '12000',
    '24000',
    '0',
    '1',
    'active',
    'Imported from legacy system',
  ];

  const csv = [headers.join(','), sampleRow.join(',')].join('\n');
  
  return { csv, filename: 'tenant_import_template.csv' };
}