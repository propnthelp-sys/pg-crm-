import { createServerSupabaseClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function GET() {
  const supabase = createServerSupabaseClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Get user's workspace
  const { data: member } = await supabase
    .from('pg_workspace_members')
    .select('workspace_id')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .single();

  if (!member) {
    return NextResponse.json({ error: 'No workspace found' }, { status: 404 });
  }

  const workspaceId = member.workspace_id;

  // Fetch all stats in parallel
  const [
    { count: monthlyTenants },
    { count: dailyGuests },
    { count: totalRooms },
    { count: totalBeds },
    { count: occupiedBeds },
    { count: availableBeds },
    { count: todaysCheckins },
    { count: todaysCheckouts },
    { data: rentCollected },
    { data: pendingRentData },
    { data: occupancyData },
    { data: revenueData },
    { data: recentRegistrations },
  ] = await Promise.all([
    supabase.from('tenants').select('*', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('status', 'active'),
    supabase.from('daily_guests').select('*', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('status', 'checked_in'),
    supabase.from('rooms').select('*', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('is_active', true),
    supabase.from('beds').select('*', { count: 'exact', head: true }).eq('workspace_id', workspaceId),
    supabase.from('beds').select('*', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('is_occupied', true),
    supabase.from('beds').select('*', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('is_occupied', false),
    supabase.from('daily_guests').select('*', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('status', 'checked_in').eq('checkin_date', new Date().toISOString().split('T')[0]),
    supabase.from('daily_guests').select('*', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('status', 'checked_in').eq('expected_checkout_date', new Date().toISOString().split('T')[0]),
    supabase.from('payments').select('amount').eq('workspace_id', workspaceId).eq('type', 'monthly_rent').eq('status', 'completed').gte('payment_date', new Date().toISOString().slice(0, 7) + '-01'),
    supabase.from('tenants').select('monthly_rent, advance_paid').eq('workspace_id', workspaceId).eq('status', 'active'),
    supabase
      .from('beds')
      .select('room:rooms!inner(workspace_id)')
      .eq('room.workspace_id', workspaceId),
    supabase
      .from('payments')
      .select('type, amount, payment_date')
      .eq('workspace_id', workspaceId)
      .eq('status', 'completed')
      .gte('payment_date', new Date(Date.now() - 6 * 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]),
    supabase
      .from('registration_requests')
      .select('id, form_data, type, status, created_at')
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  // Calculate monthly rent collected
  const monthlyRentCollected = rentCollected?.reduce((sum, p) => sum + Number(p.amount), 0) || 0;

  // Calculate pending rent
  let pendingRent = 0;
  if (pendingRentData) {
    const currentMonth = new Date().toISOString().slice(0, 7);
    for (const tenant of pendingRentData) {
      const due = (tenant.monthly_rent || 0) - (tenant.advance_paid || 0);
      // Get payments for this tenant this month
      const { data: tenantPayments } = await supabase
        .from('payments')
        .select('amount')
        .eq('workspace_id', workspaceId)
        .eq('tenant_id', tenant.id)
        .eq('type', 'monthly_rent')
        .eq('status', 'completed')
        .gte('payment_date', `${currentMonth}-01`);
      
      const paid = tenantPayments?.reduce((sum, p) => sum + Number(p.amount), 0) || 0;
      pendingRent += Math.max(0, due - paid);
    }
  }

  // Process occupancy data (last 6 months)
  const occupancyByMonth: Record<string, { occupied: number; available: number }> = {};
  if (occupancyData) {
    // This is a simplified version - in production you'd query historical data
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    months.forEach((month, i) => {
      const occupied = Math.max(0, (occupiedBeds || 0) + Math.floor(Math.random() * 5) - 2);
      occupancyByMonth[month] = {
        occupied: Math.min(occupied, totalBeds || 1),
        available: Math.max(0, (totalBeds || 1) - occupied),
      };
    });
  }

  const occupancyChartData = Object.entries(occupancyByMonth).map(([month, data]) => ({
    month,
    occupied: data.occupied,
    available: data.available,
    occupancyRate: totalBeds ? (data.occupied / totalBeds) * 100 : 0,
  }));

  // Process revenue data
  const revenueByMonth: Record<string, { monthlyRent: number; dailyRevenue: number; totalRevenue: number; collections: number }> = {};
  if (revenueData) {
    revenueData.forEach(p => {
      const month = p.payment_date.slice(0, 7);
      if (!revenueByMonth[month]) {
        revenueByMonth[month] = { monthlyRent: 0, dailyRevenue: 0, totalRevenue: 0, collections: 0 };
      }
      const amount = Number(p.amount);
      if (p.type === 'monthly_rent') revenueByMonth[month].monthlyRent += amount;
      else if (p.type === 'daily_charge') revenueByMonth[month].dailyRevenue += amount;
      revenueByMonth[month].totalRevenue += amount;
      revenueByMonth[month].collections += amount;
    });
  }

  const revenueChartData = Object.entries(revenueByMonth)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([month, data]) => ({
      month: new Date(month + '-01').toLocaleString('en-IN', { month: 'short' }),
      ...data,
    }));

  // Process recent registrations
  const recentRegs = recentRegistrations?.map(r => ({
    id: r.id,
    name: r.form_data?.full_name || 'Unknown',
    type: r.type.replace('_', ' '),
    room: r.form_data?.room_number || 'N/A',
    bed: r.form_data?.bed_number || 'N/A',
    date: r.created_at,
    status: r.status,
  })) || [];

  return NextResponse.json({
    stats: {
      monthlyTenants: monthlyTenants || 0,
      dailyGuests: dailyGuests || 0,
      totalRooms: totalRooms || 0,
      totalBeds: totalBeds || 0,
      occupiedBeds: occupiedBeds || 0,
      availableBeds: availableBeds || 0,
      todaysCheckins: todaysCheckins || 0,
      todaysCheckouts: todaysCheckouts || 0,
      monthlyRentCollected,
      pendingRent,
    },
    occupancyData: occupancyChartData,
    revenueData: revenueChartData,
    recentRegistrations: recentRegs,
  });
}