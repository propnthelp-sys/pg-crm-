'use client';

import * as React from 'react';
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
} from 'lucide-react';

// Mock data for development
const mockStats = [
  {
    title: 'Monthly Tenants',
    value: 42,
    change: '+3',
    changeType: 'increase' as const,
    trend: 'up' as const,
    icon: <Users className="h-6 w-6" />,
  },
  {
    title: 'Daily Guests',
    value: 8,
    change: '-2',
    changeType: 'decrease' as const,
    trend: 'down' as const,
    icon: <UserPlus className="h-6 w-6" />,
  },
  {
    title: 'Total Rooms',
    value: 24,
    change: '0',
    changeType: 'neutral' as const,
    trend: 'neutral' as const,
    icon: <Building2 className="h-6 w-6" />,
  },
  {
    title: 'Total Beds',
    value: 72,
    change: '0',
    changeType: 'neutral' as const,
    trend: 'neutral' as const,
    icon: <BedDouble className="h-6 w-6" />,
  },
  {
    title: 'Occupied Beds',
    value: 58,
    change: '+5',
    changeType: 'increase' as const,
    trend: 'up' as const,
    icon: <Bed className="h-6 w-6" />,
  },
  {
    title: 'Available Beds',
    value: 14,
    change: '-5',
    changeType: 'decrease' as const,
    trend: 'down' as const,
    icon: <BedDouble className="h-6 w-6" />,
  },
  {
    title: "Today's Check-ins",
    value: 3,
    change: '+1',
    changeType: 'increase' as const,
    trend: 'up' as const,
    icon: <CalendarCheck className="h-6 w-6" />,
  },
  {
    title: "Today's Check-outs",
    value: 1,
    change: '0',
    changeType: 'neutral' as const,
    trend: 'neutral' as const,
    icon: <CalendarX className="h-6 w-6" />,
  },
  {
    title: 'Monthly Rent Collected',
    value: formatCurrency(345000),
    change: '+12%',
    changeType: 'increase' as const,
    trend: 'up' as const,
    icon: <Rupee className="h-6 w-6" />,
  },
  {
    title: 'Pending Rent',
    value: formatCurrency(45000),
    change: '-8%',
    changeType: 'decrease' as const,
    trend: 'down' as const,
    icon: <Clock className="h-6 w-6" />,
  },
];

const occupancyData = [
  { month: 'Jan', occupied: 45, available: 27, occupancyRate: 62.5 },
  { month: 'Feb', occupied: 52, available: 20, occupancyRate: 72.2 },
  { month: 'Mar', occupied: 58, available: 14, occupancyRate: 80.5 },
  { month: 'Apr', occupied: 55, available: 17, occupancyRate: 76.4 },
  { month: 'May', occupied: 60, available: 12, occupancyRate: 83.3 },
  { month: 'Jun', occupied: 58, available: 14, occupancyRate: 80.5 },
];

const revenueData = [
  { month: 'Jan', monthlyRent: 280000, dailyRevenue: 45000, totalRevenue: 325000, collections: 310000 },
  { month: 'Feb', monthlyRent: 310000, dailyRevenue: 52000, totalRevenue: 362000, collections: 340000 },
  { month: 'Mar', monthlyRent: 340000, dailyRevenue: 58000, totalRevenue: 398000, collections: 380000 },
  { month: 'Apr', monthlyRent: 320000, dailyRevenue: 55000, totalRevenue: 375000, collections: 360000 },
  { month: 'May', monthlyRent: 350000, dailyRevenue: 62000, totalRevenue: 412000, collections: 400000 },
  { month: 'Jun', monthlyRent: 345000, dailyRevenue: 60000, totalRevenue: 405000, collections: 390000 },
];

const recentRegistrations = [
  { id: '1', name: 'Rajesh Kumar', type: 'Monthly Tenant', room: 'A-101', bed: '1', date: '2024-06-15', status: 'approved' },
  { id: '2', name: 'Priya Sharma', type: 'Daily Guest', room: 'B-205', bed: '2', date: '2024-06-14', status: 'checked_in' },
  { id: '3', name: 'Amit Patel', type: 'Monthly Tenant', room: 'A-102', bed: '1', date: '2024-06-13', status: 'pending' },
  { id: '4', name: 'Sneha Reddy', type: 'Daily Guest', room: 'C-301', bed: '1', date: '2024-06-12', status: 'checked_out' },
  { id: '5', name: 'Vikram Singh', type: 'Monthly Tenant', room: 'B-203', bed: '2', date: '2024-06-11', status: 'approved' },
];

export default function DashboardPage() {
  return (
    <div className="space-y-6 page-transition">
      {/* Page Header */}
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

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        {mockStats.map((stat) => (
          <StatCard key={stat.title} {...stat} />
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid gap-4 lg:grid-cols-2">
        <OccupancyChart data={occupancyData} />
        <RevenueChart data={revenueData} />
      </div>

      {/* Recent Registrations & Quick Stats */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Recent Registrations */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Registrations</CardTitle>
            <Button variant="ghost" size="sm">View All</Button>
          </CardHeader>
          <CardContent className="p-0">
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
                        reg.status === 'checked_out' ? 'gray' :
                        'warning'
                      }>
                        {reg.status.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Quick Actions / Summary */}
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
                  <p className="text-2xl font-bold text-green-600">80.5%</p>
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
                  <p className="text-2xl font-bold">₹3.45L</p>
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
                  <p className="text-2xl font-bold text-orange-600">₹45K</p>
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
                  <p className="text-2xl font-bold">42</p>
                </div>
              </div>
            </div>
            <Separator />
            <Button variant="outline" className="w-full">
              View Detailed Reports
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}