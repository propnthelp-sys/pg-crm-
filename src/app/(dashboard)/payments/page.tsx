'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { getPayments, createPayment, getPendingRent, getRevenueReport } from '@/actions/payment';
import { getTenants } from '@/actions/tenant';
import { getDailyGuests } from '@/actions/daily-guest';
import { formatCurrency, formatRelativeTime } from '@/lib/utils';
import { Plus, Search, Download, Filter, Receipt, Calendar, Clock, AlertCircle, Loader2, Filter as FilterIcon } from 'lucide-react';

export default function PaymentsPage() {
  const [payments, setPayments] = React.useState<any[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(20);
  const [isLoading, setIsLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState('all');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');
  
  const [pendingRent, setPendingRent] = React.useState<any[]>([]);
  const [revenueReport, setRevenueReport] = React.useState<any>(null);
  
  const [showPaymentModal, setShowPaymentModal] = React.useState(false);
  const [paymentFormData, setPaymentFormData] = React.useState({
    tenant_id: '',
    guest_id: '',
    type: 'monthly_rent',
    amount: 0,
    status: 'completed',
    payment_date: new Date().toISOString().split('T')[0],
    payment_method: '',
    transaction_id: '',
    reference: '',
    notes: '',
  });
  const [tenants, setTenants] = React.useState<any[]>([]);
  const [guests, setGuests] = React.useState<any[]>([]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const fetchPayments = async () => {
    setIsLoading(true);
    try {
      const result = await getPayments({
        type: typeFilter,
        status: statusFilter,
        start_date: dateFrom,
        end_date: dateTo,
        page,
        limit,
      });
      if (result.error) {
        toast({ title: 'Error', description: result.error, variant: 'destructive' });
      } else {
        setPayments(result.payments || []);
        setTotal(result.total || 0);
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to fetch payments', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchPendingRent = async () => {
    try {
      const result = await getPendingRent();
      if (!result.error) setPendingRent(result.pending || []);
    } catch {
      console.error('Failed to fetch pending rent');
    }
  };

  const fetchRevenueReport = async () => {
    try {
      const result = await getRevenueReport();
      if (!result.error) setRevenueReport(result.report);
    } catch {
      console.error('Failed to fetch revenue report');
    }
  };

  const fetchTenantsAndGuests = async () => {
    try {
      const [tenantsResult, guestsResult] = await Promise.all([
        getTenants({ status: 'active', limit: 100 }),
        getDailyGuests({ status: 'checked_in', limit: 100 }),
      ]);
      if (!tenantsResult.error) setTenants(tenantsResult.tenants || []);
      if (!guestsResult.error) setGuests(guestsResult.guests || []);
    } catch {
      console.error('Failed to fetch tenants/guests');
    }
  };

  useEffect(() => {
    fetchPayments();
    fetchPendingRent();
    fetchRevenueReport();
    fetchTenantsAndGuests();
  }, [page, typeFilter, statusFilter, dateFrom, dateTo]);

  const handleDownloadReceipt = async (paymentId: string) => {
    try {
      const response = await fetch(`/api/payments/receipt?payment_id=${paymentId}`);
      if (response.ok) {
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `receipt-${payments.find(p => p.id === paymentId)?.payment_number || paymentId}.pdf`;
        link.click();
        URL.revokeObjectURL(url);
        toast({ title: 'Downloaded', description: 'Receipt PDF downloaded.' });
      } else {
        const error = await response.json();
        toast({ title: 'Error', description: error.error || 'Failed to download receipt', variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to download receipt', variant: 'destructive' });
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(paymentFormData).forEach(([k, v]) => {
        if (v !== '' && v !== undefined && v !== null) {
          fd.append(k, String(v));
        }
      });
      
      const result = await createPayment(fd);
      
      if (result.error) {
        toast({ title: 'Error', description: result.error, variant: 'destructive' });
      } else {
        toast({ title: 'Success', description: 'Payment recorded successfully' });
        resetPaymentForm();
        fetchPayments();
        fetchPendingRent();
        fetchRevenueReport();
      }
    } catch {
      toast({ title: 'Error', description: 'An unexpected error occurred', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetPaymentForm = () => {
    setPaymentFormData({
      tenant_id: '',
      guest_id: '',
      type: 'monthly_rent',
      amount: 0,
      status: 'completed',
      payment_date: new Date().toISOString().split('T')[0],
      payment_method: '',
      transaction_id: '',
      reference: '',
      notes: '',
    });
    setShowPaymentModal(false);
  };

  const openPaymentModal = () => {
    resetPaymentForm();
    fetchTenantsAndGuests();
    setShowPaymentModal(true);
  };

  // Summary stats from revenue report
  const stats = React.useMemo(() => {
    if (!revenueReport) return {
      collected: 0,
      pending: 0,
      dailyRevenue: 0,
      outstanding: 0,
    };
    return {
      collected: revenueReport.monthly_rent + revenueReport.daily_revenue,
      pending: pendingRent.reduce((sum: number, p: any) => sum + p.remaining_amount, 0),
      dailyRevenue: revenueReport.daily_revenue,
      outstanding: pendingRent.reduce((sum: number, p: any) => sum + p.remaining_amount, 0),
    };
  }, [revenueReport, pendingRent]);

  return (
    <div className="space-y-6 page-transition">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Payments & Rent</h1>
          <p className="text-muted-foreground">Track rent collections, pending payments, and payment history</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => toast({ title: 'Coming soon', description: 'CSV export will be available' })}>
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button onClick={openPaymentModal}>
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
                <p className="text-3xl font-bold">{formatCurrency(stats.collected)}</p>
                <p className="text-sm text-green-600">Monthly + Daily</p>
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
                <p className="text-3xl font-bold text-destructive">{formatCurrency(stats.pending)}</p>
                <p className="text-sm text-muted-foreground">{pendingRent.length} tenants overdue</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-red-100 text-red-600">
                <FilterIcon className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="stat-card">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Daily Revenue</p>
                <p className="text-3xl font-bold">{formatCurrency(stats.dailyRevenue)}</p>
                <p className="text-sm text-green-600">This month</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                <Calendar className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="stat-card">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Outstanding</p>
                <p className="text-3xl font-bold text-orange-600">{formatCurrency(stats.outstanding)}</p>
                <p className="text-sm text-muted-foreground">Including deposits</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
                <AlertCircle className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Revenue Breakdown (if available) */}
      {revenueReport && (
        <Card>
          <CardHeader>
            <CardTitle>Revenue Breakdown (This Month)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="p-4 rounded-lg bg-green-50 border border-green-200">
                <p className="text-sm text-green-700 font-medium">Monthly Rent</p>
                <p className="text-2xl font-bold text-green-900">{formatCurrency(revenueReport.monthly_rent)}</p>
                <p className="text-xs text-green-600">{(revenueReport.monthly_rent / revenueReport.total * 100).toFixed(1)}% of total</p>
              </div>
              <div className="p-4 rounded-lg bg-blue-50 border border-blue-200">
                <p className="text-sm text-blue-700 font-medium">Daily Revenue</p>
                <p className="text-2xl font-bold text-blue-900">{formatCurrency(revenueReport.daily_revenue)}</p>
                <p className="text-xs text-blue-600">{(revenueReport.daily_revenue / revenueReport.total * 100).toFixed(1)}% of total</p>
              </div>
              <div className="p-4 rounded-lg bg-purple-50 border border-purple-200">
                <p className="text-sm text-purple-700 font-medium">Total Revenue</p>
                <p className="text-2xl font-bold text-purple-900">{formatCurrency(revenueReport.total)}</p>
                <p className="text-xs text-purple-600">Collections: {formatCurrency(revenueReport.collections)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="all" className="space-y-4">
        <TabsList>
          <TabsTrigger value="all">All Payments</TabsTrigger>
          <TabsTrigger value="pending">Pending Rent ({pendingRent.length})</TabsTrigger>
          <TabsTrigger value="monthly">Monthly Rent</TabsTrigger>
          <TabsTrigger value="daily">Daily Charges</TabsTrigger>
          <TabsTrigger value="deposits">Deposits</TabsTrigger>
        </TabsList>

        {/* All Payments Tab */}
        <TabsContent value="all">
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row gap-4 mb-4">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search payments..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="w-full sm:w-40">
                    <SelectValue placeholder="All Types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="monthly_rent">Monthly Rent</SelectItem>
                    <SelectItem value="daily_charge">Daily Charges</SelectItem>
                    <SelectItem value="deposit">Deposits</SelectItem>
                    <SelectItem value="advance">Advances</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full sm:w-36">
                    <SelectValue placeholder="All Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="failed">Failed</SelectItem>
                    <SelectItem value="refunded">Refunded</SelectItem>
                    <SelectItem value="partial">Partial</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              {isLoading ? (
                <div className="p-8 text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
                  <p className="mt-4 text-muted-foreground">Loading payments...</p>
                </div>
              ) : payments.length === 0 ? (
                <div className="p-8 text-center">
                  <Receipt className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <h3 className="font-medium mb-1">No payments found</h3>
                  <p className="text-muted-foreground mb-4">Record your first payment to get started</p>
                  <Button onClick={openPaymentModal}>Record Payment</Button>
                </div>
              ) : (
                <>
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
                      {payments.map((payment) => (
                        <TableRow key={payment.id} className="table-row-hover">
                          <TableCell className="font-mono text-sm">{payment.payment_number}</TableCell>
                          <TableCell className="font-medium">
                            {payment.tenant ? (
                              <>
                                <span>{payment.tenant.full_name}</span>
                                <span className="ml-2 text-xs text-muted-foreground">({payment.tenant.tenant_number})</span>
                              </>
                            ) : payment.guest ? (
                              <>
                                <span>{payment.guest.full_name}</span>
                                <span className="ml-2 text-xs text-muted-foreground">({payment.guest.guest_number})</span>
                              </>
                            ) : (
                              'N/A'
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">{payment.type.replace('_', ' ')}</Badge>
                          </TableCell>
                          <TableCell className="font-medium">{formatCurrency(payment.amount)}</TableCell>
                          <TableCell>
                            <Badge variant={
                              payment.status === 'completed' ? 'success' :
                              payment.status === 'pending' ? 'warning' :
                              payment.status === 'partial' ? 'info' : 'destructive'
                            }>
                              {payment.status}
                            </Badge>
                          </TableCell>
                          <TableCell>{new Date(payment.payment_date).toLocaleDateString('en-IN')}</TableCell>
                          <TableCell>{payment.payment_method || '-'}</TableCell>
                          <TableCell className="font-mono text-sm">{payment.reference || payment.transaction_id || '-'}</TableCell>
                          <TableCell>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDownloadReceipt(payment.id)} disabled={payment.status !== 'completed'}>
                              <Receipt className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  <div className="flex items-center justify-between p-4 border-t">
                    <p className="text-sm text-muted-foreground">
                      Showing {((page - 1) * limit) + 1} to {Math.min(page * limit, total)} of {total} results
                    </p>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                        Previous
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={page * limit >= total}>
                        Next
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Pending Rent Tab */}
        <TabsContent value="pending">
          <Card>
            <CardHeader>
              <CardTitle>Pending Rent Collections</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {pendingRent.length === 0 ? (
                <div className="p-8 text-center">
                  <Receipt className="h-12 w-12 mx-auto text-green-500 mb-4" />
                  <h3 className="font-medium mb-1">All caught up!</h3>
                  <p className="text-muted-foreground">No pending rent payments</p>
                </div>
              ) : (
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
                    {pendingRent.map((p, i) => (
                      <TableRow key={i} className="table-row-hover">
                        <TableCell className="font-medium">{p.tenant}</TableCell>
                        <TableCell>{p.room}</TableCell>
                        <TableCell className="text-destructive font-medium">{formatCurrency(p.remaining_amount)}</TableCell>
                        <TableCell>{new Date(p.dueDate).toLocaleDateString('en-IN')}</TableCell>
                        <TableCell>
                          <Badge variant={p.daysOverdue > 0 ? 'destructive' : 'warning'}>
                            {p.daysOverdue > 0 ? `${p.daysOverdue} days overdue` : 'Due today'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button size="sm" variant="outline" onClick={() => toast({ title: 'Reminder sent', description: `Reminder sent to ${p.tenant}` })}>
                            Remind
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Monthly Rent Tab */}
        <TabsContent value="monthly">
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row gap-4 mb-4">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input placeholder="Search monthly rent..." className="pl-10" />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full sm:w-40">
                    <SelectValue placeholder="All Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="partial">Partial</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Payment #</TableHead>
                    <TableHead>Tenant</TableHead>
                    <TableHead>Room</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Receipt</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.filter(p => p.type === 'monthly_rent').map((payment) => (
                    <TableRow key={payment.id} className="table-row-hover">
                      <TableCell className="font-mono text-sm">{payment.payment_number}</TableCell>
                      <TableCell className="font-medium">{payment.tenant?.full_name || 'N/A'}</TableCell>
                      <TableCell>{payment.tenant?.room?.number || 'N/A'}</TableCell>
                      <TableCell className="font-medium">{formatCurrency(payment.amount)}</TableCell>
                      <TableCell>
                        <Badge variant={
                          payment.status === 'completed' ? 'success' :
                          payment.status === 'pending' ? 'warning' :
                          payment.status === 'partial' ? 'info' : 'destructive'
                        }>
                          {payment.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{new Date(payment.payment_date).toLocaleDateString('en-IN')}</TableCell>
                      <TableCell>{payment.payment_method || '-'}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDownloadReceipt(payment.id)} disabled={payment.status !== 'completed'}>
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

        {/* Daily Charges Tab */}
        <TabsContent value="daily">
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row gap-4 mb-4">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input placeholder="Search daily charges..." className="pl-10" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Payment #</TableHead>
                    <TableHead>Guest</TableHead>
                    <TableHead>Room</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Receipt</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.filter(p => p.type === 'daily_charge').map((payment) => (
                    <TableRow key={payment.id} className="table-row-hover">
                      <TableCell className="font-mono text-sm">{payment.payment_number}</TableCell>
                      <TableCell className="font-medium">{payment.guest?.full_name || 'N/A'}</TableCell>
                      <TableCell>{payment.guest?.room?.number || 'N/A'}</TableCell>
                      <TableCell className="font-medium">{formatCurrency(payment.amount)}</TableCell>
                      <TableCell>
                        <Badge variant={
                          payment.status === 'completed' ? 'success' :
                          payment.status === 'pending' ? 'warning' : 'destructive'
                        }>
                          {payment.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{new Date(payment.payment_date).toLocaleDateString('en-IN')}</TableCell>
                      <TableCell>{payment.payment_method || '-'}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDownloadReceipt(payment.id)} disabled={payment.status !== 'completed'}>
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

        {/* Deposits Tab */}
        <TabsContent value="deposits">
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row gap-4 mb-4">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input placeholder="Search deposits..." className="pl-10" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Payment #</TableHead>
                    <TableHead>Tenant</TableHead>
                    <TableHead>Room</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Receipt</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.filter(p => p.type === 'deposit').map((payment) => (
                    <TableRow key={payment.id} className="table-row-hover">
                      <TableCell className="font-mono text-sm">{payment.payment_number}</TableCell>
                      <TableCell className="font-medium">{payment.tenant?.full_name || 'N/A'}</TableCell>
                      <TableCell>{payment.tenant?.room?.number || 'N/A'}</TableCell>
                      <TableCell className="font-medium">{formatCurrency(payment.amount)}</TableCell>
                      <TableCell>
                        <Badge variant={
                          payment.status === 'completed' ? 'success' :
                          payment.status === 'pending' ? 'warning' : 'destructive'
                        }>
                          {payment.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{new Date(payment.payment_date).toLocaleDateString('en-IN')}</TableCell>
                      <TableCell>{payment.payment_method || '-'}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDownloadReceipt(payment.id)} disabled={payment.status !== 'completed'}>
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
      </Tabs>

      {/* Record Payment Modal */}
      <Dialog open={showPaymentModal} onOpenChange={setShowPaymentModal}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmitPayment} className="space-y-4 py-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="payment_type">Payment Type *</Label>
                <Select value={paymentFormData.type} onValueChange={v => setPaymentFormData({...paymentFormData, type: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly_rent">Monthly Rent</SelectItem>
                    <SelectItem value="daily_charge">Daily Charge</SelectItem>
                    <SelectItem value="deposit">Security Deposit</SelectItem>
                    <SelectItem value="advance">Advance Payment</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="payment_tenant">Tenant</Label>
                <Select value={paymentFormData.tenant_id} onValueChange={v => setPaymentFormData({...paymentFormData, tenant_id: v, guest_id: ''})}>
                  <SelectTrigger><SelectValue placeholder="Select tenant" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">None (Guest payment)</SelectItem>
                    {tenants.map(t => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.full_name} ({t.tenant_number}) - {t.room?.number || 'No room'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="payment_guest">Daily Guest</Label>
                <Select value={paymentFormData.guest_id} onValueChange={v => setPaymentFormData({...paymentFormData, guest_id: v, tenant_id: ''})}>
                  <SelectTrigger><SelectValue placeholder="Select guest" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">None (Tenant payment)</SelectItem>
                    {guests.map(g => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.full_name} ({g.guest_number}) - {g.room?.number || 'No room'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="payment_amount">Amount (₹) *</Label>
                <Input id="payment_amount" type="number" value={paymentFormData.amount} onChange={e => setPaymentFormData({...paymentFormData, amount: parseFloat(e.target.value) || 0})} min={1} step={100} required />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="payment_status">Status</Label>
                <Select value={paymentFormData.status} onValueChange={v => setPaymentFormData({...paymentFormData, status: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="partial">Partial</SelectItem>
                    <SelectItem value="failed">Failed</SelectItem>
                    <SelectItem value="refunded">Refunded</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="payment_date">Payment Date *</Label>
                <Input id="payment_date" type="date" value={paymentFormData.payment_date} onChange={e => setPaymentFormData({...paymentFormData, payment_date: e.target.value})} required max={new Date().toISOString().split('T')[0]} />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="payment_method">Payment Method</Label>
                <Select value={paymentFormData.payment_method} onValueChange={v => setPaymentFormData({...paymentFormData, payment_method: v})}>
                  <SelectTrigger><SelectValue placeholder="Select method" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="upi">UPI</SelectItem>
                    <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                    <SelectItem value="card">Card</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="transaction_id">Transaction ID</Label>
                <Input id="transaction_id" value={paymentFormData.transaction_id} onChange={e => setPaymentFormData({...paymentFormData, transaction_id: e.target.value})} placeholder="UPI ref, IMPS ref, etc." />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="reference">Reference / Notes</Label>
                <Input id="reference" value={paymentFormData.reference} onChange={e => setPaymentFormData({...paymentFormData, reference: e.target.value})} placeholder="Additional reference" />
              </div>
              
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="notes">Notes</Label>
                <textarea id="notes" value={paymentFormData.notes} onChange={e => setPaymentFormData({...paymentFormData, notes: e.target.value})} className="min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring" placeholder="Additional notes..." />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button type="button" variant="outline" onClick={resetPaymentForm}>Cancel</Button>
              <Button type="submit" loading={isSubmitting}>
                Record Payment
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

import { Search, Calendar, Clock, Receipt, Filter as FilterIcon, AlertCircle, Loader2, Calendar as CalendarIcon } from 'lucide-react';