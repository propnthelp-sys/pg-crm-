'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { getTenants, createTenant, updateTenant, deleteTenant, transferTenant, getAvailableBeds } from '@/actions/tenant';
import { Plus, Search, Filter, Download, Upload, Edit, Trash2, MoreHorizontal, Building2, Bed, ArrowRightLeft } from 'lucide-react';

export default function TenantsPage() {
  const [tenants, setTenants] = React.useState<any[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(20);
  const [isLoading, setIsLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [roomFilter, setRoomFilter] = React.useState('all');
  const [showAddModal, setShowAddModal] = React.useState(false);
  const [editingTenant, setEditingTenant] = React.useState<any>(null);
  const [formData, setFormData] = React.useState({
    full_name: '',
    phone: '',
    email: '',
    permanent_address: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    emergency_contact_relation: '',
    aadhaar_number: '',
    aadhaar_consent: false,
    joining_date: new Date().toISOString().split('T')[0],
    room_id: '',
    bed_id: '',
    monthly_rent: 0,
    deposit_amount: 0,
    advance_paid: 0,
    rent_due_day: 1,
    status: 'active',
    notes: '',
    is_historical: false,
    historical_join_date: '',
  });
  const [availableRooms, setAvailableRooms] = React.useState<any[]>([]);
  const [availableBeds, setAvailableBeds] = React.useState<any[]>([]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const fetchTenants = async () => {
    setIsLoading(true);
    try {
      const result = await getTenants({
        search,
        status: statusFilter,
        room_id: roomFilter !== 'all' ? roomFilter : undefined,
        page,
        limit,
      });
      if (result.error) {
        toast({ title: 'Error', description: result.error, variant: 'destructive' });
      } else {
        setTenants(result.tenants || []);
        setTotal(result.total || 0);
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to fetch tenants', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchRoomsAndBeds = async () => {
    try {
      // This would ideally come from a rooms API - for now we'll fetch from the rooms page data
      // In a real app, you'd have a dedicated API for available rooms/beds
    } catch {
      console.error('Failed to fetch rooms');
    }
  };

  React.useEffect(() => {
    fetchTenants();
    fetchRoomsAndBeds();
  }, [page, search, statusFilter, roomFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(formData).forEach(([k, v]) => {
        if (typeof v === 'boolean') fd.append(k, String(v));
        else if (v !== '' && v !== undefined && v !== null) fd.append(k, String(v));
      });

      let result;
      if (editingTenant) {
        fd.append('id', editingTenant.id);
        result = await updateTenant(fd);
      } else {
        result = await createTenant(fd);
      }

      if (result.error) {
        toast({ title: 'Error', description: result.error, variant: 'destructive' });
      } else {
        toast({ title: 'Success', description: editingTenant ? 'Tenant updated' : 'Tenant created' });
        resetForm();
        fetchTenants();
      }
    } catch {
      toast({ title: 'Error', description: 'An unexpected error occurred', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this tenant? This action cannot be undone.')) return;
    const result = await deleteTenant(id);
    if (result.error) toast({ title: 'Error', description: result.error, variant: 'destructive' });
    else { toast({ title: 'Success', description: 'Tenant deleted' }); fetchTenants(); }
  };

  const handleEdit = (tenant: any) => {
    setEditingTenant(tenant);
    setFormData({
      full_name: tenant.full_name,
      phone: tenant.phone,
      email: tenant.email || '',
      permanent_address: tenant.permanent_address || '',
      emergency_contact_name: tenant.emergency_contact_name || '',
      emergency_contact_phone: tenant.emergency_contact_phone || '',
      emergency_contact_relation: tenant.emergency_contact_relation || '',
      aadhaar_number: tenant.aadhaar_number || '',
      aadhaar_consent: tenant.aadhaar_consent || false,
      joining_date: tenant.joining_date,
      room_id: tenant.room_id || '',
      bed_id: tenant.bed_id || '',
      monthly_rent: tenant.monthly_rent,
      deposit_amount: tenant.deposit_amount,
      advance_paid: tenant.advance_paid,
      rent_due_day: tenant.rent_due_day,
      status: tenant.status,
      notes: tenant.notes || '',
      is_historical: tenant.is_historical || false,
      historical_join_date: tenant.historical_join_date || '',
    });
    setShowAddModal(true);
  };

  const resetForm = () => {
    setEditingTenant(null);
    setShowAddModal(false);
    setFormData({
      full_name: '',
      phone: '',
      email: '',
      permanent_address: '',
      emergency_contact_name: '',
      emergency_contact_phone: '',
      emergency_contact_relation: '',
      aadhaar_number: '',
      aadhaar_consent: false,
      joining_date: new Date().toISOString().split('T')[0],
      room_id: '',
      bed_id: '',
      monthly_rent: 0,
      deposit_amount: 0,
      advance_paid: 0,
      rent_due_day: 1,
      status: 'active',
      notes: '',
      is_historical: false,
      historical_join_date: '',
    });
  };

  const openAddModal = () => {
    resetForm();
    setShowAddModal(true);
  };

  return (
    <div className="space-y-6 page-transition">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tenants</h1>
          <p className="text-muted-foreground">Manage monthly tenants and their details</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => toast({ title: 'Coming soon', description: 'CSV export will be available' })}>
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => toast({ title: 'Coming soon', description: 'CSV import will be available' })}>
            <Upload className="mr-2 h-4 w-4" />
            Import
          </Button>
          <Button onClick={openAddModal}>
            <Plus className="mr-2 h-4 w-4" />
            Add Tenant
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name, phone, tenant number..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-10"
                onKeyDown={e => e.key === 'Enter' && fetchTenants()}
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="pending_approval">Pending Approval</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="checked_out">Checked Out</SelectItem>
              </SelectContent>
            </Select>
            <Select value={roomFilter} onValueChange={setRoomFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="All Rooms" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Rooms</SelectItem>
                {availableRooms.map(r => <SelectItem key={r.id} value={r.id}>{r.number} (Block {r.building_code})</SelectItem>)}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => toast({ title: 'Coming soon', description: 'Advanced filters' })}>
              <Filter className="mr-2 h-4 w-4" />
              Advanced
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
              <p className="mt-4 text-muted-foreground">Loading tenants...</p>
            </div>
          ) : tenants.length === 0 ? (
            <div className="p-8 text-center">
              <Building2 className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
              <h3 className="font-medium mb-1">No tenants found</h3>
              <p className="text-muted-foreground mb-4">Add your first tenant to get started</p>
              <Button onClick={openAddModal}>Add Tenant</Button>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tenant #</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Room</TableHead>
                    <TableHead>Bed</TableHead>
                    <TableHead>Rent</TableHead>
                    <TableHead>Deposit</TableHead>
                    <TableHead>Joining Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tenants.map((tenant) => (
                    <TableRow key={tenant.id} className="table-row-hover">
                      <TableCell className="font-mono text-sm">{tenant.tenant_number}</TableCell>
                      <TableCell className="font-medium">{tenant.full_name}</TableCell>
                      <TableCell>{tenant.phone}</TableCell>
                      <TableCell>{tenant.room?.number || 'Not assigned'}</TableCell>
                      <TableCell>{tenant.bed?.number || 'Not assigned'}</TableCell>
                      <TableCell>₹{Number(tenant.monthly_rent).toLocaleString()}</TableCell>
                      <TableCell>₹{Number(tenant.deposit_amount).toLocaleString()}</TableCell>
                      <TableCell>{new Date(tenant.joining_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</TableCell>
                      <TableCell>
                        <Badge variant={
                          tenant.status === 'active' ? 'success' :
                          tenant.status === 'pending_approval' ? 'warning' :
                          tenant.status === 'inactive' ? 'secondary' : 'destructive'
                        }>
                          {tenant.status.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(tenant)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(tenant.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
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

      {/* Add/Edit Tenant Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingTenant ? 'Edit Tenant' : 'Add New Tenant'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="full_name">Full Name *</Label>
                <Input id="full_name" value={formData.full_name} onChange={e => setFormData({...formData, full_name: e.target.value})} required placeholder="John Doe" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number *</Label>
                <Input id="phone" type="tel" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} required placeholder="+91 98765 43210" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} placeholder="john@example.com" />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="permanent_address">Permanent Address</Label>
                <Input id="permanent_address" value={formData.permanent_address} onChange={e => setFormData({...formData, permanent_address: e.target.value})} placeholder="Full address" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="emergency_contact_name">Emergency Contact Name</Label>
                <Input id="emergency_contact_name" value={formData.emergency_contact_name} onChange={e => setFormData({...formData, emergency_contact_name: e.target.value})} placeholder="Jane Doe" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="emergency_contact_phone">Emergency Contact Phone</Label>
                <Input id="emergency_contact_phone" type="tel" value={formData.emergency_contact_phone} onChange={e => setFormData({...formData, emergency_contact_phone: e.target.value})} placeholder="+91 98765 43211" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="emergency_contact_relation">Relation</Label>
                <Input id="emergency_contact_relation" value={formData.emergency_contact_relation} onChange={e => setFormData({...formData, emergency_contact_relation: e.target.value})} placeholder="Mother/Father/Spouse" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="aadhaar_number">Aadhaar Number (Optional)</Label>
                <Input id="aadhaar_number" value={formData.aadhaar_number} onChange={e => setFormData({...formData, aadhaar_number: e.target.value})} placeholder="XXXX XXXX XXXX" maxLength={14} />
              </div>
              <div className="space-y-2 flex items-center">
                <input
                  type="checkbox"
                  id="aadhaar_consent"
                  checked={formData.aadhaar_consent}
                  onChange={e => setFormData({...formData, aadhaar_consent: e.target.checked})}
                  className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                />
                <Label htmlFor="aadhaar_consent" className="ml-2 cursor-pointer">Aadhaar consent given</Label>
              </div>
              <div className="space-y-2">
                <Label htmlFor="joining_date">Joining Date *</Label>
                <Input id="joining_date" type="date" value={formData.joining_date} onChange={e => setFormData({...formData, joining_date: e.target.value})} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="room_id">Room</Label>
                <Select value={formData.room_id} onValueChange={v => setFormData({...formData, room_id: v, bed_id: ''})}>
                  <SelectTrigger><SelectValue placeholder="Select room" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">No room assigned</SelectItem>
                    {availableRooms.map(r => <SelectItem key={r.id} value={r.id}>{r.number} (Block {r.building_code}) - {r.occupied_beds}/{r.total_beds} occupied</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="bed_id">Bed</Label>
                <Select value={formData.bed_id} onValueChange={v => setFormData({...formData, bed_id: v})} disabled={!formData.room_id}>
                  <SelectTrigger><SelectValue placeholder="Select bed" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">No bed assigned</SelectItem>
                    {availableBeds.map(b => <SelectItem key={b.id} value={b.id}>Bed {b.number}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="monthly_rent">Monthly Rent (₹) *</Label>
                <Input id="monthly_rent" type="number" value={formData.monthly_rent} onChange={e => setFormData({...formData, monthly_rent: parseFloat(e.target.value) || 0})} min={0} step={100} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="deposit_amount">Security Deposit (₹)</Label>
                <Input id="deposit_amount" type="number" value={formData.deposit_amount} onChange={e => setFormData({...formData, deposit_amount: parseFloat(e.target.value) || 0})} min={0} step={100} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="advance_paid">Advance Paid (₹)</Label>
                <Input id="advance_paid" type="number" value={formData.advance_paid} onChange={e => setFormData({...formData, advance_paid: parseFloat(e.target.value) || 0})} min={0} step={100} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rent_due_day">Rent Due Day</Label>
                <Select value={String(formData.rent_due_day)} onValueChange={v => setFormData({...formData, rent_due_day: parseInt(v)})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 28 }, (_, i) => i + 1).map(day => <SelectItem key={day} value={String(day)}>{day}{day===1?'st':day===2?'nd':day===3?'rd':'th'}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select value={formData.status} onValueChange={v => setFormData({...formData, status: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="pending_approval">Pending Approval</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                    <SelectItem value="checked_out">Checked Out</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="notes">Notes</Label>
                <textarea id="notes" value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})} className="min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring" placeholder="Additional notes..." />
              </div>
              <div className="space-y-2 flex items-center">
                <input type="checkbox" id="is_historical" checked={formData.is_historical} onChange={e => setFormData({...formData, is_historical: e.target.checked})} className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary" />
                <Label htmlFor="is_historical" className="ml-2 cursor-pointer">Historical Import</Label>
              </div>
              <div className="space-y-2" style={{ display: formData.is_historical ? 'block' : 'none' }}>
                <Label htmlFor="historical_join_date">Original Join Date</Label>
                <Input id="historical_join_date" type="date" value={formData.historical_join_date} onChange={e => setFormData({...formData, historical_join_date: e.target.value})} />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button type="button" variant="outline" onClick={resetForm}>Cancel</Button>
              <Button type="submit" loading={isSubmitting}>
                {editingTenant ? 'Update Tenant' : 'Create Tenant'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}