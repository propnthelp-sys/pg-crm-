'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { getRegistrations, reviewRegistration, getAvailableRoomsAndBeds } from '@/actions/registration';
import { Search, Filter, Eye, CheckCircle, XCircle, Building2, Bed } from 'lucide-react';

const statusOptions = [
  { value: 'all', label: 'All Status' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

const typeOptions = [
  { value: 'all', label: 'All Types' },
  { value: 'new_tenant', label: 'New Tenant' },
  { value: 'existing_tenant_update', label: 'Existing Tenant Update' },
  { value: 'daily_guest', label: 'Daily Guest' },
];

export default function RegistrationsPage() {
  const [registrations, setRegistrations] = React.useState<any[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(20);
  const [isLoading, setIsLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [typeFilter, setTypeFilter] = React.useState('all');
  const [selectedReg, setSelectedReg] = React.useState<any>(null);
  const [rooms, setRooms] = React.useState<any[]>([]);
  const [reviewLoading, setReviewLoading] = React.useState(false);

  const fetchRegistrations = async () => {
    setIsLoading(true);
    try {
      const result = await getRegistrations({
        status: statusFilter,
        type: typeFilter,
        page,
        limit,
      });
      if (result.error) {
        toast({ title: 'Error', description: result.error, variant: 'destructive' });
      } else {
        setRegistrations(result.registrations || []);
        setTotal(result.total || 0);
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to fetch registrations', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchRooms = async () => {
    try {
      const result = await getAvailableRoomsAndBeds();
      if (!result.error) setRooms(result.rooms || []);
    } catch {
      console.error('Failed to fetch rooms');
    }
  };

  React.useEffect(() => {
    fetchRegistrations();
    fetchRooms();
  }, [page, statusFilter, typeFilter]);

  const handleReview = async (action: 'approve' | 'reject') => {
    if (!selectedReg) return;
    setReviewLoading(true);
    try {
      const fd = new FormData();
      fd.append('registration_id', selectedReg.id);
      fd.append('action', action);
      if (selectedReg.review_notes) fd.append('review_notes', selectedReg.review_notes);
      if (selectedReg.allocated_room_id) fd.append('allocated_room_id', selectedReg.allocated_room_id);
      if (selectedReg.allocated_bed_id) fd.append('allocated_bed_id', selectedReg.allocated_bed_id);

      const result = await reviewRegistration(fd);
      if (result.error) {
        toast({ title: 'Error', description: result.error, variant: 'destructive' });
      } else {
        toast({ title: 'Success', description: `Registration ${action}d successfully` });
        setSelectedReg(null);
        fetchRegistrations();
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to process registration', variant: 'destructive' });
    } finally {
      setReviewLoading(false);
    }
  };

  const openReviewDialog = (reg: any) => {
    setSelectedReg({ ...reg, review_notes: '', allocated_room_id: '', allocated_bed_id: '' });
  };

  const handleRegChange = (field: string, value: string) => {
    setSelectedReg(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="space-y-6 page-transition">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Registration Requests</h1>
          <p className="text-muted-foreground">Review and approve tenant/guest registrations from QR code</p>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name, phone..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-40">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map(opt => <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                {typeOptions.map(opt => <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Registrations Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
              <p className="mt-4 text-muted-foreground">Loading registrations...</p>
            </div>
          ) : registrations.length === 0 ? (
            <div className="p-8 text-center">
              <Building2 className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
              <h3 className="font-medium mb-1">No registration requests</h3>
              <p className="text-muted-foreground">Registrations from QR code will appear here</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {registrations.map((reg) => (
                    <TableRow key={reg.id} className="table-row-hover">
                      <TableCell className="font-mono text-sm">{reg.id.slice(0, 8)}...</TableCell>
                      <TableCell>
                        <Badge variant={
                          reg.type === 'new_tenant' ? 'default' :
                          reg.type === 'daily_guest' ? 'info' : 'secondary'
                        }>
                          {reg.type.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium">{reg.form_data?.full_name || 'N/A'}</TableCell>
                      <TableCell>{reg.form_data?.phone || 'N/A'}</TableCell>
                      <TableCell>
                        <Badge variant={
                          reg.status === 'pending' ? 'warning' :
                          reg.status === 'approved' ? 'success' :
                          'destructive'
                        }>
                          {reg.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{new Date(reg.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openReviewDialog(reg)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination */}
              {total > limit && (
                <div className="flex items-center justify-between p-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    Showing {((page - 1) * limit) + 1} to {Math.min(page * limit, total)} of {total}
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
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Review Dialog */}
      <Dialog open={!!selectedReg} onOpenChange={open => !open && setSelectedReg(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Review Registration</DialogTitle>
          </DialogHeader>
          {selectedReg && (
            <div className="space-y-6 py-4">
              <div className="grid gap-4 md:grid-cols-2 border rounded-lg p-4 bg-muted/50">
                <div>
                  <p className="text-sm text-muted-foreground">Type</p>
                  <p className="font-medium capitalize">{selectedReg.type.replace('_', ' ')}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  <Badge variant={
                    selectedReg.status === 'pending' ? 'warning' :
                    selectedReg.status === 'approved' ? 'success' : 'destructive'
                  }>
                    {selectedReg.status}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Name</p>
                  <p className="font-medium">{selectedReg.form_data?.full_name || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Phone</p>
                  <p className="font-medium">{selectedReg.form_data?.phone || 'N/A'}</p>
                </div>
                <div className="md:col-span-2">
                  <p className="text-sm text-muted-foreground">Email</p>
                  <p>{selectedReg.form_data?.email || 'Not provided'}</p>
                </div>
                {selectedReg.type === 'new_tenant' && (
                  <>
                    <div className="md:col-span-2">
                      <p className="text-sm text-muted-foreground">Joining Date</p>
                      <p>{selectedReg.form_data?.joining_date ? new Date(selectedReg.form_data.joining_date).toLocaleDateString() : 'Not provided'}</p>
                    </div>
                    <div className="md:col-span-2">
                      <p className="text-sm text-muted-foreground">Monthly Rent</p>
                      <p>₹{Number(selectedReg.form_data?.monthly_rent || 0).toLocaleString()}</p>
                    </div>
                  </>
                )}
                {selectedReg.type === 'daily_guest' && (
                  <>
                    <div className="md:col-span-2">
                      <p className="text-sm text-muted-foreground">Check-in</p>
                      <p>{selectedReg.form_data?.checkin_date} {selectedReg.form_data?.checkin_time}</p>
                    </div>
                    <div className="md:col-span-2">
                      <p className="text-sm text-muted-foreground">Check-out</p>
                      <p>{selectedReg.form_data?.expected_checkout_date} {selectedReg.form_data?.expected_checkout_time}</p>
                    </div>
                    <div className="md:col-span-2">
                      <p className="text-sm text-muted-foreground">Daily Rate</p>
                      <p>₹{Number(selectedReg.form_data?.daily_rate || 0).toLocaleString()}/day</p>
                    </div>
                  </>
                )}
              </div>

              {selectedReg.status === 'pending' && (
                <div className="space-y-4 border-t pt-4">
                  <h4 className="font-medium">Allocation (Required for Approval)</h4>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Room</Label>
                      <Select value={selectedReg.allocated_room_id || ''} onValueChange={v => handleRegChange('allocated_room_id', v)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select room" />
                        </SelectTrigger>
                        <SelectContent>
                          {rooms.map(room => (
                            <SelectItem key={room.id} value={room.id}>
                              {room.floor?.building?.name || 'Building'} - {room.number} ({room.available_beds?.length || 0} beds available)
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Bed</Label>
                      <Select value={selectedReg.allocated_bed_id || ''} onValueChange={v => handleRegChange('allocated_bed_id', v)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select bed" />
                        </SelectTrigger>
                        <SelectContent>
                          {selectedReg.allocated_room_id && rooms.find(r => r.id === selectedReg.allocated_room_id)?.available_beds?.map((bed: any) => (
                            <SelectItem key={bed.id} value={bed.id}>Bed {bed.number}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="md:col-span-2 space-y-2">
                      <Label htmlFor="review_notes">Review Notes (Optional)</Label>
                      <textarea
                        id="review_notes"
                        value={selectedReg.review_notes || ''}
                        onChange={e => handleRegChange('review_notes', e.target.value)}
                        className="min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                        placeholder="Internal notes for approval/rejection..."
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-3 pt-4 border-t">
                    <Button variant="outline" onClick={() => setSelectedReg(null)}>Cancel</Button>
                    <Button variant="destructive" onClick={() => handleReview('reject')} loading={reviewLoading}>
                      <XCircle className="mr-2 h-4 w-4" />
                      Reject
                    </Button>
                    <Button onClick={() => handleReview('approve')} loading={reviewLoading} disabled={!selectedReg.allocated_bed_id}>
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Approve
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}