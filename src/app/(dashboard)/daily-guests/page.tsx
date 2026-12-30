'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { getDailyGuests, createDailyGuest, updateDailyGuest, checkInGuest, checkOutGuest, getTodayCheckins, getTodayCheckouts } from '@/actions/daily-guest';
import { getAvailableRoomsAndBeds } from '@/actions/registration';
import { Plus, Search, Calendar, Clock, CheckCircle, XCircle, AlertCircle, Loader2, LogIn, LogOut, ArrowRightLeft } from 'lucide-react';

export default function DailyGuestsPage() {
  const [guests, setGuests] = React.useState<any[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(20);
  const [isLoading, setIsLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [roomFilter, setRoomFilter] = React.useState('all');
  const [showAddModal, setShowAddModal] = React.useState(false);
  const [editingGuest, setEditingGuest] = React.useState<any>(null);
  const [formData, setFormData] = React.useState({
    full_name: '',
    phone: '',
    email: '',
    address: '',
    id_document_type: '',
    id_document_number: '',
    checkin_date: new Date().toISOString().split('T')[0],
    checkin_time: new Date().toTimeString().slice(0, 5),
    expected_checkout_date: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    expected_checkout_time: '11:00',
    room_id: '',
    bed_id: '',
    daily_rate: 0,
    advance_paid: 0,
    notes: '',
  });
  const [availableRooms, setAvailableRooms] = React.useState<any[]>([]);
  const [availableBeds, setAvailableBeds] = React.useState<any[]>([]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [todayCheckins, setTodayCheckins] = React.useState<any[]>([]);
  const [todayCheckouts, setTodayCheckouts] = React.useState<any[]>([]);

  const fetchGuests = async () => {
    setIsLoading(true);
    try {
      const result = await getDailyGuests({
        search,
        status: statusFilter,
        room_id: roomFilter !== 'all' ? roomFilter : undefined,
        page,
        limit,
      });
      if (result.error) {
        toast({ title: 'Error', description: result.error, variant: 'destructive' });
      } else {
        setGuests(result.guests || []);
        setTotal(result.total || 0);
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to fetch guests', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTodayStats = async () => {
    try {
      const [checkinsResult, checkoutsResult] = await Promise.all([
        getTodayCheckins(),
        getTodayCheckouts(),
      ]);
      if (!checkinsResult.error) setTodayCheckins(checkinsResult.checkins || []);
      if (!checkoutsResult.error) setTodayCheckouts(checkoutsResult.checkouts || []);
    } catch {
      console.error('Failed to fetch today stats');
    }
  };

  const fetchRoomsAndBeds = async () => {
    try {
      const result = await getAvailableRoomsAndBeds();
      if (!result.error) setAvailableRooms(result.rooms || []);
    } catch {
      console.error('Failed to fetch rooms');
    }
  };

  useEffect(() => {
    fetchGuests();
    fetchTodayStats();
    fetchRoomsAndBeds();
  }, [page, search, statusFilter, roomFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(formData).forEach(([k, v]) => {
        if (v !== '' && v !== undefined && v !== null) {
          fd.append(k, String(v));
        }
      });

      let result;
      if (editingGuest) {
        fd.append('id', editingGuest.id);
        result = await updateDailyGuest(fd);
      } else {
        result = await createDailyGuest(fd);
      }

      if (result.error) {
        toast({ title: 'Error', description: result.error, variant: 'destructive' });
      } else {
        toast({ title: 'Success', description: editingGuest ? 'Guest updated' : 'Guest created' });
        resetForm();
        fetchGuests();
        fetchTodayStats();
      }
    } catch {
      toast({ title: 'Error', description: 'An unexpected error occurred', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCheckIn = async (guestId: string, bedId: string) => {
    const result = await checkInGuest(guestId, bedId);
    if (result.error) {
      toast({ title: 'Error', description: result.error, variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: 'Guest checked in' });
      fetchGuests();
      fetchTodayStats();
    }
  };

  const handleCheckOut = async (guestId: string) => {
    if (!confirm('Check out this guest? This will release the bed.')) return;
    const result = await checkOutGuest(guestId);
    if (result.error) {
      toast({ title: 'Error', description: result.error, variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: 'Guest checked out' });
      fetchGuests();
      fetchTodayStats();
    }
  };

  const handleRoomChange = async (roomId: string) => {
    setFormData(prev => ({ ...prev, room_id: roomId, bed_id: '' }));
    if (roomId) {
      const room = availableRooms.find(r => r.id === roomId);
      if (room?.available_beds) {
        setAvailableBeds(room.available_beds);
      }
    } else {
      setAvailableBeds([]);
    }
  };

  const handleEdit = (guest: any) => {
    setEditingGuest(guest);
    setFormData({
      full_name: guest.full_name,
      phone: guest.phone,
      email: guest.email || '',
      address: guest.address || '',
      id_document_type: guest.id_document_type || '',
      id_document_number: guest.id_document_number || '',
      checkin_date: guest.checkin_date,
      checkin_time: guest.checkin_time,
      expected_checkout_date: guest.expected_checkout_date,
      expected_checkout_time: guest.expected_checkout_time,
      room_id: guest.room_id || '',
      bed_id: guest.bed_id || '',
      daily_rate: guest.daily_rate,
      advance_paid: guest.advance_paid,
      notes: guest.notes || '',
    });
    // Load beds for the selected room
    if (guest.room_id) {
      const room = availableRooms.find(r => r.id === guest.room_id);
      if (room?.available_beds) {
        setAvailableBeds(room.available_beds);
      }
    }
    setShowAddModal(true);
  };

  const resetForm = () => {
    setEditingGuest(null);
    setShowAddModal(false);
    setFormData({
      full_name: '',
      phone: '',
      email: '',
      address: '',
      id_document_type: '',
      id_document_number: '',
      checkin_date: new Date().toISOString().split('T')[0],
      checkin_time: new Date().toTimeString().slice(0, 5),
      expected_checkout_date: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      expected_checkout_time: '11:00',
      room_id: '',
      bed_id: '',
      daily_rate: 0,
      advance_paid: 0,
      notes: '',
    });
    setAvailableBeds([]);
  };

  const openAddModal = () => {
    resetForm();
    setShowAddModal(true);
  };

  return (
    <div className="space-y-6 page-transition">
      {/* Header with stats */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Daily Guests</h1>
          <p className="text-muted-foreground">Manage daily guest stays and check-ins</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => {}}>
            <Calendar className="mr-2 h-4 w-4" />
            Today's Check-ins ({todayCheckins.length})
          </Button>
          <Button variant="outline" size="sm" onClick={() => {}}>
            <Clock className="mr-2 h-4 w-4" />
            Today's Check-outs ({todayCheckouts.length})
          </Button>
          <Button onClick={openAddModal}>
            <Plus className="mr-2 h-4 w-4" />
            Add Daily Guest
          </Button>
        </div>
      </div>

      {/* Today's Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="stat-card border-green-500/30">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Today's Check-ins</p>
                <p className="text-3xl font-bold text-green-600">{todayCheckins.length}</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-100 text-green-600">
                <LogIn className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="stat-card border-orange-500/30">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Today's Check-outs</p>
                <p className="text-3xl font-bold text-orange-600">{todayCheckouts.length}</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
                <LogOut className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="stat-card border-blue-500/30">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Currently Staying</p>
                <p className="text-3xl font-bold">{guests.filter(g => g.status === 'checked_in').length}</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                <AlertCircle className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="stat-card border-purple-500/30">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Pending Approval</p>
                <p className="text-3xl font-bold">{guests.filter(g => g.status === 'pending_approval').length}</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-purple-100 text-purple-600">
                <Clock className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name, phone, guest number..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-10"
                onKeyDown={e => e.key === 'Enter' && fetchGuests()}
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="checked_in">Checked In</SelectItem>
                <SelectItem value="checked_out">Checked Out</SelectItem>
                <SelectItem value="pending_approval">Pending Approval</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            <Select value={roomFilter} onValueChange={setRoomFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="All Rooms" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Rooms</SelectItem>
                {availableRooms.map(r => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.floor?.building?.name || 'Building'} - {r.number} ({r.available_beds?.length || 0} beds)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Guests Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
              <p className="mt-4 text-muted-foreground">Loading guests...</p>
            </div>
          ) : guests.length === 0 ? (
            <div className="p-8 text-center">
              <Calendar className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
              <h3 className="font-medium mb-1">No daily guests found</h3>
              <p className="text-muted-foreground mb-4">Add your first daily guest to get started</p>
              <Button onClick={openAddModal}>Add Daily Guest</Button>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Guest #</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Room</TableHead>
                    <TableHead>Bed</TableHead>
                    <TableHead>Check-in</TableHead>
                    <TableHead>Check-out</TableHead>
                    <TableHead>Rate/Day</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Advance</TableHead>
                    <TableHead>Remaining</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {guests.map((guest) => (
                    <TableRow key={guest.id} className="table-row-hover">
                      <TableCell className="font-mono text-sm">{guest.guest_number}</TableCell>
                      <TableCell className="font-medium">{guest.full_name}</TableCell>
                      <TableCell>{guest.phone}</TableCell>
                      <TableCell>{guest.room?.number || 'Not assigned'}</TableCell>
                      <TableCell>{guest.bed?.number || 'Not assigned'}</TableCell>
                      <TableCell>{new Date(`${guest.checkin_date}T${guest.checkin_time}`).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</TableCell>
                      <TableCell>{guest.expected_checkout_date ? new Date(`${guest.expected_checkout_date}T${guest.expected_checkout_time}`).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'N/A'}</TableCell>
                      <TableCell>₹{Number(guest.daily_rate).toLocaleString()}</TableCell>
                      <TableCell>₹{Number(guest.total_amount || 0).toLocaleString()}</TableCell>
                      <TableCell>₹{Number(guest.advance_paid || 0).toLocaleString()}</TableCell>
                      <TableCell className={Number(guest.remaining_amount || 0) > 0 ? 'text-destructive' : 'text-green-600'}>₹{Number(guest.remaining_amount || 0).toLocaleString()}</TableCell>
                      <TableCell>
                        <Badge variant={
                          guest.status === 'checked_in' ? 'info' :
                          guest.status === 'checked_out' ? 'success' :
                          guest.status === 'pending_approval' ? 'warning' :
                          'destructive'
                        }>
                          {guest.status.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          {guest.status === 'pending_approval' && guest.bed_id && (
                            <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => handleCheckIn(guest.id, guest.bed_id)}>
                              <LogIn className="h-4 w-4" />
                            </Button>
                          )}
                          {guest.status === 'checked_in' && (
                            <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => handleCheckOut(guest.id)}>
                              <LogOut className="h-4 w-4" />
                            </Button>
                          )}
                          {guest.bed_id && guest.room_id && (
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(guest)}>
                              <ArrowRightLeft className="h-4 w-4" />
                            </Button>
                          )}
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(guest)}>
                            <span className="sr-only">Edit</span>
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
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

      {/* Add/Edit Guest Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingGuest ? 'Edit Daily Guest' : 'Add Daily Guest'}</DialogTitle>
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
                <Label htmlFor="address">Address</Label>
                <Input id="address" value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} placeholder="Current address" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="id_document_type">ID Document Type</Label>
                <Select value={formData.id_document_type} onValueChange={v => setFormData({...formData, id_document_type: v})}>
                  <SelectTrigger><SelectValue placeholder="Select document type" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="aadhaar">Aadhaar Card</SelectItem>
                    <SelectItem value="pan">PAN Card</SelectItem>
                    <SelectItem value="passport">Passport</SelectItem>
                    <SelectItem value="driving_license">Driving License</SelectItem>
                    <SelectItem value="photo">Photo ID</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="id_document_number">ID Document Number (Masked)</Label>
                <Input id="id_document_number" value={formData.id_document_number} onChange={e => setFormData({...formData, id_document_number: e.target.value})} placeholder="****1234" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="checkin_date">Check-in Date *</Label>
                <Input id="checkin_date" type="date" value={formData.checkin_date} onChange={e => setFormData({...formData, checkin_date: e.target.value})} required min={new Date().toISOString().split('T')[0]} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="checkin_time">Check-in Time *</Label>
                <Input id="checkin_time" type="time" value={formData.checkin_time} onChange={e => setFormData({...formData, checkin_time: e.target.value})} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="expected_checkout_date">Expected Checkout Date *</Label>
                <Input id="expected_checkout_date" type="date" value={formData.expected_checkout_date} onChange={e => setFormData({...formData, expected_checkout_date: e.target.value})} required min={formData.checkin_date} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="expected_checkout_time">Expected Checkout Time *</Label>
                <Input id="expected_checkout_time" type="time" value={formData.expected_checkout_time} onChange={e => setFormData({...formData, expected_checkout_time: e.target.value})} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="room_id">Room</Label>
                <Select value={formData.room_id} onValueChange={handleRoomChange}>
                  <SelectTrigger><SelectValue placeholder="Select room" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">No room assigned</SelectItem>
                    {availableRooms.map(r => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.floor?.building?.name || 'Building'} - {r.number} ({r.available_beds?.length || 0} beds)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="bed_id">Bed</Label>
                <Select value={formData.bed_id} onValueChange={v => setFormData({...formData, bed_id: v})} disabled={!formData.room_id}>
                  <SelectTrigger><SelectValue placeholder="Select bed" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">No bed assigned</SelectItem>
                    {availableBeds.map(b => (
                      <SelectItem key={b.id} value={b.id}>Bed {b.number}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="daily_rate">Daily Rate (₹) *</Label>
                <Input id="daily_rate" type="number" value={formData.daily_rate} onChange={e => setFormData({...formData, daily_rate: parseFloat(e.target.value) || 0})} min={0} step={100} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="advance_paid">Advance Paid (₹)</Label>
                <Input id="advance_paid" type="number" value={formData.advance_paid} onChange={e => setFormData({...formData, advance_paid: parseFloat(e.target.value) || 0})} min={0} step={100} />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="notes">Notes</Label>
                <textarea id="notes" value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})} className="min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring" placeholder="Additional notes..." />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button type="button" variant="outline" onClick={resetForm}>Cancel</Button>
              <Button type="submit" loading={isSubmitting}>
                {editingGuest ? 'Update Guest' : 'Create Guest'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

import { Search, Calendar, Clock, LogIn, LogOut, AlertCircle, ArrowRightLeft } from 'lucide-react';