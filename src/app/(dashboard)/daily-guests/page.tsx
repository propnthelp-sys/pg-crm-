'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, Calendar, Clock, CheckCircle, XCircle, AlertCircle } from 'lucide-react';

const mockGuests = [
  { id: '1', guestNumber: 'DG-001', name: 'Rahul Verma', phone: '+91 98765 43220', room: 'A-101', bed: '3', checkin: '2024-06-15 14:00', checkout: '2024-06-18 11:00', dailyRate: 800, totalDays: 3, advance: 1600, remaining: 800, status: 'checked_in' },
  { id: '2', guestNumber: 'DG-002', name: 'Meera Joshi', phone: '+91 98765 43221', room: 'B-201', bed: '2', checkin: '2024-06-14 10:00', checkout: '2024-06-16 10:00', dailyRate: 1000, totalDays: 2, advance: 2000, remaining: 0, status: 'checked_in' },
  { id: '3', guestNumber: 'DG-003', name: 'Karan Mehta', phone: '+91 98765 43222', room: 'A-102', bed: '2', checkin: '2024-06-10 16:00', checkout: '2024-06-12 10:00', dailyRate: 800, totalDays: 2, advance: 1600, remaining: 0, status: 'checked_out' },
  { id: '4', guestNumber: 'DG-004', name: 'Pooja Agarwal', phone: '+91 98765 43223', room: 'C-301', bed: '2', checkin: '2024-06-15 12:00', checkout: '2024-06-20 10:00', dailyRate: 1200, totalDays: 5, advance: 3000, remaining: 3000, status: 'checked_in' },
];

export default function DailyGuestsPage() {
  return (
    <div className="space-y-6 page-transition">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Daily Guests</h1>
          <p className="text-muted-foreground">Manage daily guest stays and check-ins</p>
        </div>
        <Button size="sm">
          <Plus className="mr-2 h-4 w-4" />
          Add Daily Guest
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4 mb-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search guests..." className="pl-10" />
            </div>
            <Button variant="outline">
              <Calendar className="mr-2 h-4 w-4" />
              Today's Check-ins
            </Button>
            <Button variant="outline">
              <Clock className="mr-2 h-4 w-4" />
              Today's Check-outs
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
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
              </TableRow>
            </TableHeader>
            <TableBody>
              {mockGuests.map((guest) => (
                <TableRow key={guest.id} className="table-row-hover">
                  <TableCell className="font-mono text-sm">{guest.guestNumber}</TableCell>
                  <TableCell className="font-medium">{guest.name}</TableCell>
                  <TableCell>{guest.phone}</TableCell>
                  <TableCell>{guest.room}</TableCell>
                  <TableCell>{guest.bed}</TableCell>
                  <TableCell>{new Date(guest.checkin).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</TableCell>
                  <TableCell>{new Date(guest.checkout).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</TableCell>
                  <TableCell>₹{guest.dailyRate}</TableCell>
                  <TableCell>₹{guest.dailyRate * guest.totalDays}</TableCell>
                  <TableCell>₹{guest.advance}</TableCell>
                  <TableCell className={guest.remaining > 0 ? 'text-destructive' : 'text-green-600'}>₹{guest.remaining}</TableCell>
                  <TableCell>
                    <Badge variant={
                      guest.status === 'checked_in' ? 'info' :
                      guest.status === 'checked_out' ? 'success' :
                      'warning'
                    }>
                      {guest.status === 'checked_in' ? 'Checked In' : guest.status === 'checked_out' ? 'Checked Out' : 'Expired'}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

// Need to import Table components
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';