'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Search, Download, Filter, Receipt } from 'lucide-react';

const mockPayments = [
  { id: '1', paymentNumber: 'PAY-001', tenant: 'Rajesh Kumar', type: 'Monthly Rent', amount: 12000, status: 'completed', date: '2024-06-01', method: 'UPI', ref: 'UPI123456' },
  { id: '2', paymentNumber: 'PAY-002', tenant: 'Priya Sharma', type: 'Monthly Rent', amount: 12000, status: 'completed', date: '2024-06-01', method: 'Cash', ref: 'CASH001' },
  { id: '3', paymentNumber: 'PAY-003', tenant: 'Amit Patel', type: 'Monthly Rent', amount: 10000, status: 'pending', date: '2024-06-01', method: '-', ref: '-' },
  { id: '4', paymentNumber: 'PAY-004', tenant: 'Sneha Reddy', type: 'Monthly Rent', amount: 15000, status: 'completed', date: '2024-06-02', method: 'Bank Transfer', ref: 'IMPS789012' },
  { id: '5', paymentNumber: 'PAY-005', tenant: 'Daily Guest - Rahul', type: 'Daily Charge', amount: 2400, status: 'completed', date: '2024-06-15', method: 'UPI', ref: 'UPI654321' },
  { id: '6', paymentNumber: 'PAY-006', tenant: 'Vikram Singh', type: 'Deposit', amount: 30000, status: 'completed', date: '2024-05-20', method: 'Cash', ref: 'CASH002' },
];

const pendingPayments = [
  { tenant: 'Amit Patel', room: 'A-102', due: 10000, dueDate: '2024-06-01', daysOverdue: 14 },
  { tenant: 'Anjali Gupta', room: 'C-301', due: 18000, dueDate: '2024-06-01', daysOverdue: 14 },
  { tenant: 'Daily Guest - Rahul', room: 'A-101', due: 800, dueDate: '2024-06-18', daysOverdue: 0 },
];

export default function PaymentsPage() {
  return (
    <div className="space-y-6 page-transition">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Payments & Rent</h1>
          <p className="text-muted-foreground">Track rent collections, pending payments, and payment history</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button size="sm">
            <Plus className="mr-2 h-4 w-4" />
            Record Payment
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="stat-card">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Collected This Month</p>
                <p className="text-3xl font-bold">₹3,45,000</p>
                <p className="text-sm text-green-600">+12% vs last month</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-100 text-green-600">
                <Receipt className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="stat-card">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Pending Rent</p>
                <p className="text-3xl font-bold text-destructive">₹45,000</p>
                <p className="text-sm text-muted-foreground">3 tenants overdue</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-red-100 text-red-600">
                <Filter className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="stat-card">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Daily Revenue</p>
                <p className="text-3xl font-bold">₹60,000</p>
                <p className="text-sm text-green-600">This month</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                <Plus className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="stat-card">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Outstanding</p>
                <p className="text-3xl font-bold text-orange-600">₹1,25,000</p>
                <p className="text-sm text-muted-foreground">Including deposits</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
                <Search className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="all" className="space-y-4">
        <TabsList>
          <TabsTrigger value="all">All Payments</TabsTrigger>
          <TabsTrigger value="pending">Pending ({pendingPayments.length})</TabsTrigger>
          <TabsTrigger value="monthly">Monthly Rent</TabsTrigger>
          <TabsTrigger value="daily">Daily Charges</TabsTrigger>
          <TabsTrigger value="deposits">Deposits</TabsTrigger>
        </TabsList>

        <TabsContent value="all">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Payment #</TableHead>
                    <TableHead>Tenant / Guest</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Receipt</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mockPayments.map((payment) => (
                    <TableRow key={payment.id} className="table-row-hover">
                      <TableCell className="font-mono text-sm">{payment.paymentNumber}</TableCell>
                      <TableCell className="font-medium">{payment.tenant}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{payment.type}</Badge>
                      </TableCell>
                      <TableCell>₹{payment.amount.toLocaleString()}</TableCell>
                      <TableCell>
                        <Badge variant={
                          payment.status === 'completed' ? 'success' :
                          payment.status === 'pending' ? 'warning' : 'destructive'
                        }>
                          {payment.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{new Date(payment.date).toLocaleDateString('en-IN')}</TableCell>
                      <TableCell>{payment.method}</TableCell>
                      <TableCell className="font-mono text-sm">{payment.ref}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <Receipt className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pending">
          <Card>
            <CardHeader>
              <CardTitle>Pending Rent Collections</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tenant</TableHead>
                    <TableHead>Room</TableHead>
                    <TableHead>Due Amount</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Days Overdue</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendingPayments.map((p, i) => (
                    <TableRow key={i} className="table-row-hover">
                      <TableCell className="font-medium">{p.tenant}</TableCell>
                      <TableCell>{p.room}</TableCell>
                      <TableCell className="text-destructive font-medium">₹{p.due.toLocaleString()}</TableCell>
                      <TableCell>{new Date(p.dueDate).toLocaleDateString('en-IN')}</TableCell>
                      <TableCell>
                        <Badge variant={p.daysOverdue > 0 ? 'destructive' : 'warning'}>
                          {p.daysOverdue > 0 ? `${p.daysOverdue} days overdue` : 'Due today'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button size="sm" variant="outline">Remind</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="monthly">
          <div className="text-center py-12 text-muted-foreground">Monthly rent view - coming soon</div>
        </TabsContent>
        <TabsContent value="daily">
          <div className="text-center py-12 text-muted-foreground">Daily charges view - coming soon</div>
        </TabsContent>
        <TabsContent value="deposits">
          <div className="text-center py-12 text-muted-foreground">Deposits view - coming soon</div>
        </TabsContent>
      </Tabs>
    </div>
  );
}