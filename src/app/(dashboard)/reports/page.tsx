'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DatePicker } from '@/components/ui/date-picker';
import { Download, BarChart3, TrendingUp, FileText, Calendar } from 'lucide-react';
import { OccupancyChart } from '@/components/charts/occupancy-chart';
import { RevenueChart } from '@/components/charts/revenue-chart';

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

export default function ReportsPage() {
  const [period, setPeriod] = React.useState('6months');

  return (
    <div className="space-y-6 page-transition">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports & Analytics</h1>
          <p className="text-muted-foreground">View occupancy trends, revenue reports, and export data</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Select period" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1month">Last Month</SelectItem>
              <SelectItem value="3months">Last 3 Months</SelectItem>
              <SelectItem value="6months">Last 6 Months</SelectItem>
              <SelectItem value="1year">Last Year</SelectItem>
              <SelectItem value="custom">Custom Range</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline">
            <Download className="mr-2 h-4 w-4" />
            Export PDF
          </Button>
          <Button variant="outline">
            <FileText className="mr-2 h-4 w-4" />
            Export Excel
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="stat-card">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Avg. Occupancy</p>
                <p className="text-3xl font-bold">76.2%</p>
                <p className="text-sm text-green-600">+4.2% vs last period</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-100 text-green-600">
                <TrendingUp className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="stat-card">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Revenue</p>
                <p className="text-3xl font-bold">₹22.77L</p>
                <p className="text-sm text-green-600">+15.3% vs last period</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                <BarChart3 className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="stat-card">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Collection Rate</p>
                <p className="text-3xl font-bold">94.8%</p>
                <p className="text-sm text-green-600">+2.1% vs last period</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-purple-100 text-purple-600">
                <TrendingUp className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="stat-card">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Avg. Stay Duration</p>
                <p className="text-3xl font-bold">8.5 months</p>
                <p className="text-sm text-muted-foreground">Monthly tenants</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
                <Calendar className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <OccupancyChart data={occupancyData} />
        <RevenueChart data={revenueData} />
      </div>

      {/* Additional Reports */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Tenant Turnover</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div>
                  <p className="font-medium">New Tenants (6 months)</p>
                  <p className="text-sm text-muted-foreground">18 new registrations</p>
                </div>
                <Badge variant="success">+18</Badge>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div>
                  <p className="font-medium">Check-outs (6 months)</p>
                  <p className="text-sm text-muted-foreground">12 tenants left</p>
                </div>
                <Badge variant="destructive">-12</Badge>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div>
                  <p className="font-medium">Net Growth</p>
                  <p className="text-sm text-muted-foreground">+6 tenants</p>
                </div>
                <Badge variant="success">+6</Badge>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div>
                  <p className="font-medium">Avg. Tenant Lifetime</p>
                  <p className="text-sm text-muted-foreground">14.2 months</p>
                </div>
                <span className="text-lg font-bold">14.2m</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Revenue Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div>
                  <p className="font-medium">Monthly Rent</p>
                  <p className="text-sm text-muted-foreground">72% of total</p>
                </div>
                <span className="text-lg font-bold">₹16.4L</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div>
                  <p className="font-medium">Daily Guest Revenue</p>
                  <p className="text-sm text-muted-foreground">18% of total</p>
                </div>
                <span className="text-lg font-bold">₹4.1L</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div>
                  <p className="font-medium">Deposits Held</p>
                  <p className="text-sm text-muted-foreground">10% of total</p>
                </div>
                <span className="text-lg font-bold">₹2.27L</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Report Templates */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Report Templates</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <Button variant="outline" className="h-auto p-4 text-left">
              <FileText className="mr-2 h-5 w-5" />
              <div>
                <p className="font-medium">Monthly Rent Roll</p>
                <p className="text-sm text-muted-foreground">All tenant rent status</p>
              </div>
            </Button>
            <Button variant="outline" className="h-auto p-4 text-left">
              <FileText className="mr-2 h-5 w-5" />
              <div>
                <p className="font-medium">Occupancy Report</p>
                <p className="text-sm text-muted-foreground">Room & bed utilization</p>
              </div>
            </Button>
            <Button variant="outline" className="h-auto p-4 text-left">
              <FileText className="mr-2 h-5 w-5" />
              <div>
                <p className="font-medium">Payment Collection</p>
                <p className="text-sm text-muted-foreground">Received vs pending</p>
              </div>
            </Button>
            <Button variant="outline" className="h-auto p-4 text-left">
              <FileText className="mr-2 h-5 w-5" />
              <div>
                <p className="font-medium">Daily Guest Log</p>
                <p className="text-sm text-muted-foreground">Check-ins & check-outs</p>
              </div>
            </Button>
            <Button variant="outline" className="h-auto p-4 text-left">
              <FileText className="mr-2 h-5 w-5" />
              <div>
                <p className="font-medium">Tenant Directory</p>
                <p className="text-sm text-muted-foreground">Contact details export</p>
              </div>
            </Button>
            <Button variant="outline" className="h-auto p-4 text-left">
              <FileText className="mr-2 h-5 w-5" />
              <div>
                <p className="font-medium">Audit Trail</p>
                <p className="text-sm text-muted-foreground">All system actions</p>
              </div>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}