'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, UserPlus, Mail, Phone, Shield, MoreHorizontal, Edit, Trash2 } from 'lucide-react';

const mockStaff = [
  { id: '1', name: 'Rajesh Kumar', email: 'rajesh@staff.com', phone: '+91 98765 43230', role: 'admin', permissions: ['tenants', 'rooms', 'payments', 'daily_guests', 'reports'], status: 'active', joined: '2024-01-15' },
  { id: '2', name: 'Priya Sharma', email: 'priya@staff.com', phone: '+91 98765 43231', role: 'staff', permissions: ['tenants', 'daily_guests'], status: 'active', joined: '2024-03-01' },
  { id: '3', name: 'Amit Patel', email: 'amit@staff.com', phone: '+91 98765 43232', role: 'staff', permissions: ['tenants', 'payments'], status: 'active', joined: '2024-04-10' },
  { id: '4', name: 'Sneha Reddy', email: 'sneha@staff.com', phone: '+91 98765 43233', role: 'staff', permissions: ['daily_guests'], status: 'pending', joined: '2024-06-01' },
];

const allPermissions = [
  { key: 'tenants', label: 'Manage Tenants', description: 'View, add, edit tenant records' },
  { key: 'rooms', label: 'Manage Rooms', description: 'Manage buildings, floors, rooms, beds' },
  { key: 'payments', label: 'Manage Payments', description: 'Record payments, view rent rolls' },
  { key: 'daily_guests', label: 'Manage Daily Guests', description: 'Check-in/out daily guests' },
  { key: 'reports', label: 'View Reports', description: 'Access analytics and reports' },
  { key: 'staff', label: 'Manage Staff', description: 'Invite and manage staff members' },
  { key: 'settings', label: 'Manage Settings', description: 'PG configuration and preferences' },
  { key: 'google_drive', label: 'Google Drive Access', description: 'Upload and manage documents' },
  { key: 'qr', label: 'QR Code Management', description: 'Regenerate and configure QR code' },
];

export default function StaffPage() {
  const [showInviteModal, setShowInviteModal] = React.useState(false);
  const [inviteEmail, setInviteEmail] = React.useState('');
  const [inviteRole, setInviteRole] = React.useState<'admin' | 'staff'>('staff');
  const [selectedPermissions, setSelectedPermissions] = React.useState<string[]>(['tenants', 'daily_guests']);

  const togglePermission = (key: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    );
  };

  return (
    <div className="space-y-6 page-transition">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Staff Management</h1>
          <p className="text-muted-foreground">Manage staff access and permissions for your PG</p>
        </div>
        <Button onClick={() => setShowInviteModal(true)}>
          <UserPlus className="mr-2 h-4 w-4" />
          Invite Staff
        </Button>
      </div>

      {/* Staff Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Permissions</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {mockStaff.map((staff) => (
                <TableRow key={staff.id} className="table-row-hover">
                  <TableCell className="font-medium">{staff.name}</TableCell>
                  <TableCell>{staff.email}</TableCell>
                  <TableCell>{staff.phone}</TableCell>
                  <TableCell>
                    <Badge variant={staff.role === 'admin' ? 'default' : 'secondary'}>
                      {staff.role.charAt(0).toUpperCase() + staff.role.slice(1)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {staff.permissions.slice(0, 3).map((p) => (
                        <Badge key={p} variant="outline" className="text-xs">
                          {allPermissions.find(perm => perm.key === p)?.label || p}
                        </Badge>
                      ))}
                      {staff.permissions.length > 3 && (
                        <Badge variant="outline" className="text-xs">
                          +{staff.permissions.length - 3} more
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={staff.status === 'active' ? 'success' : 'warning'}>
                      {staff.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{new Date(staff.joined).toLocaleDateString('en-IN')}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Invite Staff Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <CardHeader>
              <CardTitle>Invite Staff Member</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium mb-1">Email Address</label>
                  <Input
                    type="email"
                    placeholder="staff@example.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Role</label>
                  <Select value={inviteRole} onValueChange={setInviteRole}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Admin (Full Access)</SelectItem>
                      <SelectItem value="staff">Staff (Limited Access)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-3">Permissions</label>
                <div className="grid gap-3 md:grid-cols-2">
                  {allPermissions.map((perm) => (
                    <label
                      key={perm.key}
                      className="flex items-center gap-3 p-3 rounded-lg border bg-background hover:bg-muted/50 cursor-pointer transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={selectedPermissions.includes(perm.key)}
                        onChange={() => togglePermission(perm.key)}
                        className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                      />
                      <div>
                        <p className="font-medium text-sm">{perm.label}</p>
                        <p className="text-xs text-muted-foreground">{perm.description}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t">
                <Button variant="outline" onClick={() => setShowInviteModal(false)}>Cancel</Button>
                <Button onClick={() => { /* send invite */ setShowInviteModal(false); }}>
                  <Mail className="mr-2 h-4 w-4" />
                  Send Invitation
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}