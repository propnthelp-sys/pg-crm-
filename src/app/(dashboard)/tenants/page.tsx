'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, Filter, Download, Upload, MoreHorizontal } from 'lucide-react';

const mockTenants = [
  { id: '1', tenantNumber: 'TN-001', name: 'Rajesh Kumar', phone: '+91 98765 43210', room: 'A-101', bed: '1', rent: 12000, deposit: 24000, joiningDate: '2024-01-15', status: 'active' },
  { id: '2', tenantNumber: 'TN-002', name: 'Priya Sharma', phone: '+91 98765 43211', room: 'A-101', bed: '2', rent: 12000, deposit: 24000, joiningDate: '2024-02-01', status: 'active' },
  { id: '3', tenantNumber: 'TN-003', name: 'Amit Patel', phone: '+91 98765 43212', room: 'A-102', bed: '1', rent: 10000, deposit: 20000, joiningDate: '2024-03-10', status: 'active' },
  { id: '4', tenantNumber: 'TN-004', name: 'Sneha Reddy', phone: '+91 98765 43213', room: 'B-201', bed: '1', rent: 15000, deposit: 30000, joiningDate: '2024-04-05', status: 'active' },
  { id: '5', tenantNumber: 'TN-005', name: 'Vikram Singh', phone: '+91 98765 43214', room: 'B-202', bed: '2', rent: 15000, deposit: 30000, joiningDate: '2024-05-20', status: 'pending' },
  { id: '6', tenantNumber: 'TN-006', name: 'Anjali Gupta', phone: '+91 98765 43215', room: 'C-301', bed: '1', rent: 18000, deposit: 36000, joiningDate: '2024-06-01', status: 'active' },
];

export default function TenantsPage() {
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [roomFilter, setRoomFilter] = React.useState('all');

  return (
    <div className="space-y-6 page-transition">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tenants</h1>
          <p className="text-muted-foreground">Manage monthly tenants and their details</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
          <Button variant="outline" size="sm">
            <Upload className="mr-2 h-4 w-4" />
            Import
          </Button>
          <Button size="sm">
            <Plus className="mr-2 h-4 w-4" />
            Add Tenant
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name, phone, tenant number..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="pending">Pending Approval</SelectItem>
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
                <SelectItem value="A-101">A-101</SelectItem>
                <SelectItem value="A-102">A-102</SelectItem>
                <SelectItem value="B-201">B-201</SelectItem>
                <SelectItem value="B-202">B-202</SelectItem>
                <SelectItem value="C-301">C-301</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline">
              <Filter className="mr-2 h-4 w-4" />
              Advanced
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Tenants Table */}
      <Card>
        <CardContent className="p-0">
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
              {mockTenants.map((tenant) => (
                <TableRow key={tenant.id} className="table-row-hover">
                  <TableCell className="font-mono text-sm">{tenant.tenantNumber}</TableCell>
                  <TableCell className="font-medium">{tenant.name}</TableCell>
                  <TableCell>{tenant.phone}</TableCell>
                  <TableCell>{tenant.room}</TableCell>
                  <TableCell>{tenant.bed}</TableCell>
                  <TableCell>₹{tenant.rent.toLocaleString()}</TableCell>
                  <TableCell>₹{tenant.deposit.toLocaleString()}</TableCell>
                  <TableCell>{new Date(tenant.joiningDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</TableCell>
                  <TableCell>
                    <Badge variant={
                      tenant.status === 'active' ? 'success' :
                      tenant.status === 'pending' ? 'warning' :
                      'gray'
                    }>
                      {tenant.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Showing 1 to 6 of 42 results</p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled>Previous</Button>
          <Button variant="outline" size="sm">1</Button>
          <Button variant="outline" size="sm">2</Button>
          <Button variant="outline" size="sm">3</Button>
          <Button variant="outline" size="sm">Next</Button>
        </div>
      </div>
    </div>
  );
}