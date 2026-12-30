'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { StatCard } from '@/components/charts/stat-card';
import { OccupancyChart } from '@/components/charts/occupancy-chart';
import { RevenueChart } from '@/components/charts/revenue-chart';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatRelativeTime } from '@/lib/utils';
import {
  Users,
  UserPlus,
  Building2,
  Bed,
  BedDouble,
  CalendarCheck,
  CalendarX,
  Rupee,
  Clock,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownRight,
  Loader2,
} from 'lucide-react';

interface DashboardData {
  stats: {
    monthlyTenants: number;
    dailyGuests: number;
    totalRooms: number;
    totalBeds: number;
    occupiedBeds: number;
    availableBeds: number;
    todaysCheckins: number;
    todaysCheckouts: number;
    monthlyRentCollected: number;
    pendingRent: number;
  };
  occupancyData: Array<{ month: string; occupied: number; available: number; occupancyRate: number }>;
  revenueData: Array<{ month: string; monthlyRent: number; dailyRevenue: number; totalRevenue: number; collections: number }>;
  recentRegistrations: Array<{ id: string; name: string; type: string; room: string; bed: string; date: string; status: string }>;
}

export default function DashboardPage() {
  const [data, setData] = React.useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const response = await fetch('/api/dashboard/stats');
      if (response.ok) {
        const result = await response.json();
        setData(result);
      }
    } catch {
      console.error('Failed to fetch dashboard data');
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 page-transition">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-muted-foreground">Overview of your PG management metrics</p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          {[...Array(10)].map((_, i) => (
            <StatCard
              key={i}
              title="Loading..."
              value={<div className="h-8 w-32 skeleton" />}
              icon={<Loader2 className="h-6 w-6 animate-spin" />}
              loading
            />
          ))}
        </div>
      </div>
    );
  }

  const stats = data?.stats || {
    monthlyTenants: 0,
    dailyGuests: 0,
    totalRooms: 0,
    totalBeds: 0,
    occupiedBeds: 0,
    availableBeds: 0,
    todaysCheckins: 0,
    todaysCheckouts: 0,
    monthlyRentCollected: 0,
    pendingRent: 0,
  };

  const occupancyData = data?.occupancyData || [];
  const revenueData = data?.revenueData || [];
  const recentRegistrations = data?.recentRegistrations || [];

  const mockStats = [
    {
      title: 'Monthly Tenants',
      value: stats.monthlyTenants,
      change: '+3',
      changeType: 'increase' as const,
      trend: 'up' as const,
      icon: <Users className="h-6 w-6" />,
    },
    {
      title: 'Daily Guests',
      value: stats.dailyGuests,
      change: '-2',
      changeType: 'decrease' as const,
      trend: 'down' as const,
      icon: <UserPlus className="h-6 w-6" />,
    },
    {
      title: 'Total Rooms',
      value: stats.totalRooms,
      change: '0',
      changeType: 'neutral' as const,
      trend: 'neutral' as const,
      icon: <Building2 className="h-6 w-6" />,
    },
    {
      title: 'Total Beds',
      value: stats.totalBeds,
      change: '0',
      changeType: 'neutral' as const,
      trend: 'neutral' as const,
      icon: <BedDouble className="h-6 w-6" />,
    },
    {
      title: 'Occupied Beds',
      value: stats.occupiedBeds,
      change: '+5',
      changeType: 'increase' as const,
      trend: 'up' as const,
      icon: <Bed className="h-6 w-6" />,
    },
    {
      title: 'Available Beds',
      value: stats.availableBeds,
      change: '-5',
      changeType: 'decrease' as const,
      trend: 'down' as const,
      icon: <BedDouble className="h-6 w-6" />,
    },
    {
      title: "Today's Check-ins",
      value: stats.todaysCheckins,
      change: '+1',
      changeType: 'increase' as const,
      trend: 'up' as const,
      icon: <CalendarCheck className="h-6 w-6" />,
    },
    {
      title: "Today's Check-outs",
      value: stats.todaysCheckouts,
      change: '0',
      changeType: 'neutral' as const,
      trend: 'neutral' as const,
      icon: <CalendarX className="h-6 w-6" />,
    },
    {
      title: 'Monthly Rent Collected',
      value: formatCurrency(stats.monthlyRentCollected),
      change: '+12%',
      changeType: 'increase' as const,
      trend: 'up' as const,
      icon: <Rupee className="h-6 w-6" />,
    },
    {
      title: 'Pending Rent',
      value: formatCurrency(stats.pendingRent),
      change: '-8%',
      changeType: 'decrease' as const,
      trend: 'down' as const,
      icon: <Clock className="h-6 w-6" />,
    },
  ];

  return (
    <div className="space-y-6 page-transition">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">Overview of your PG management metrics</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <span className="mr-2">📊</span> Export Report
          </Button>
          <Button size="sm">
            <ArrowUpRight className="mr-2 h-4 w-4" />
            Quick Actions
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        {mockStats.map((stat) => (
          <StatCard key={stat.title} {...stat} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <OccupancyChart data={occupancyData} />
        <RevenueChart data={revenueData} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Registrations</CardTitle>
            <Button variant="ghost" size="sm">View All</Button>
          </CardHeader>
          <CardContent className="p-0">
            {recentRegistrations.length === 0 ? (
              <div className="p-8 text-center">
                <Users className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                <h3 className="font-medium mb-1">No recent registrations</h3>
                <p className="text-muted-foreground">New registrations will appear here</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Room</TableHead>
                    <TableHead>Bed</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentRegistrations.map((reg) => (
                    <TableRow key={reg.id} className="table-row-hover">
                      <TableCell className="font-medium">{reg.name}</TableCell>
                      <TableCell>{reg.type}</TableCell>
                      <TableCell>{reg.room}</TableCell>
                      <TableCell>{reg.bed}</TableCell>
                      <TableCell>{formatRelativeTime(reg.date)}</TableCell>
                      <TableCell>
                        <Badge variant={
                          reg.status === 'approved' ? 'success' :
                          reg.status === 'checked_in' ? 'info' :
                          reg.status === 'checked_out' ? 'success' :
                          'warning'
                        }>
                          {reg.status.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100 text-green-600">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-medium">Occupancy Rate</p>
                  <p className="text-2xl font-bold text-green-600">
                    {stats.totalBeds > 0 ? ((stats.occupiedBeds / stats.totalBeds) * 100).toFixed(1) : 0}%
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                  <Rupee className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-medium">This Month Revenue</p>
                  <p className="text-2xl font-bold">{formatCurrency(stats.monthlyRentCollected)}</p>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-medium">Pending Payments</p>
                  <p className="text-2xl font-bold text-orange-600">{formatCurrency(stats.pendingRent)}</p>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-100 text-purple-600">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-medium">Active Tenants</p>
                  <p className="text-2xl font-bold">{stats.monthlyTenants}</p>
                </div>
              </div>
            </div>
            <Button variant="outline" className="w-full">
              View Detailed Reports
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}