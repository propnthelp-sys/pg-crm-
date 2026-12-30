'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { QrCode, Download, Copy, ExternalLink, RefreshCw, Settings, Shield, Smartphone } from 'lucide-react';

export default function QRRegistrationPage() {
  const qrCodeUrl = 'https://pg-crm.app/register/PG-ABC123';
  const qrCodeImageUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=https://pg-crm.app/register/PG-ABC123';

  const registrationStats = [
    { label: 'Total Scans', value: '1,234', icon: Smartphone },
    { label: 'New Tenant Registrations', value: '45', icon: QrCode },
    { label: 'Existing Tenant Updates', value: '12', icon: RefreshCw },
    { label: 'Daily Guest Registrations', value: '78', icon: Shield },
  ];

  const recentScans = [
    { date: '2024-06-15 10:30', type: 'New Tenant', name: 'Rajesh Kumar', status: 'approved' },
    { date: '2024-06-14 15:45', type: 'Daily Guest', name: 'Meera Joshi', status: 'checked_in' },
    { date: '2024-06-13 09:15', type: 'Existing Tenant', name: 'Amit Patel', status: 'pending' },
    { date: '2024-06-12 14:20', type: 'New Tenant', name: 'Sneha Reddy', status: 'approved' },
    { date: '2024-06-11 11:00', type: 'Daily Guest', name: 'Karan Mehta', status: 'checked_out' },
  ];

  return (
    <div className="space-y-6 page-transition">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">QR Registration</h1>
          <p className="text-muted-foreground">Manage your PG's unique QR code for tenant and guest registration</p>
        </div>
        <Button variant="outline" size="sm">
          <Settings className="mr-2 h-4 w-4" />
          Configure Form
        </Button>
      </div>

      {/* QR Code Display */}
      <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
        <CardHeader>
          <CardTitle>Your PG Registration QR Code</CardTitle>
          <CardDescription>
            Share this QR code with prospective tenants and guests. They can scan it to register instantly.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row items-center justify-between gap-6 p-6">
          <div className="flex flex-col items-center sm:items-start gap-4">
            <div className="relative">
              <img
                src={qrCodeImageUrl}
                alt="PG Registration QR Code"
                className="h-64 w-64 rounded-lg border bg-white p-4 shadow-sm"
              />
              <div className="absolute -bottom-3 -right-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg">
                <QrCode className="h-5 w-5" />
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>Unique Code: </span>
              <code className="px-2 py-1 bg-background rounded font-mono">PG-ABC123</code>
            </div>
          </div>
          <div className="flex flex-col gap-3 w-full sm:w-auto">
            <Button className="w-full sm:w-auto" size="lg">
              <Download className="mr-2 h-4 w-4" />
              Download QR Code
            </Button>
            <Button variant="outline" className="w-full sm:w-auto">
              <Copy className="mr-2 h-4 w-4" />
              Copy Link
            </Button>
            <Button variant="outline" className="w-full sm:w-auto">
              <ExternalLink className="mr-2 h-4 w-4" />
              Test Registration
            </Button>
            <Button variant="outline" className="w-full sm:w-auto">
              <RefreshCw className="mr-2 h-4 w-4" />
              Regenerate QR
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Registration Link */}
      <Card>
        <CardHeader>
          <CardTitle>Registration Link</CardTitle>
          <CardDescription>Direct link for sharing via WhatsApp, email, or social media</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-3">
            <Input
              readOnly
              value={qrCodeUrl}
              className="flex-1 font-mono text-sm"
            />
            <Button variant="outline">
              <Copy className="mr-2 h-4 w-4" />
              Copy
            </Button>
            <Button variant="outline">
              <ExternalLink className="mr-2 h-4 w-4" />
              Open
            </Button>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            This link opens the mobile-friendly registration page with three options: New Tenant, Already Staying Here, and Daily Stay.
          </p>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        {registrationStats.map((stat) => (
          <Card key={stat.label} className="stat-card">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                  <p className="text-3xl font-bold">{stat.value}</p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <stat.icon className="h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Form Configuration */}
      <Card>
        <CardHeader>
          <CardTitle>Registration Form Fields</CardTitle>
          <CardDescription>Configure which fields are required for each registration type</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="new-tenant" className="space-y-4">
            <TabsList>
              <TabsTrigger value="new-tenant">New Tenant</TabsTrigger>
              <TabsTrigger value="existing-tenant">Existing Tenant</TabsTrigger>
              <TabsTrigger value="daily-guest">Daily Guest</TabsTrigger>
            </TabsList>

            <TabsContent value="new-tenant">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="success">Required</Badge>
                  <span>Full Name</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="success">Required</Badge>
                  <span>Mobile Number</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="default">Optional</Badge>
                  <span>Email Address</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="default">Optional</Badge>
                  <span>Permanent Address</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="success">Required</Badge>
                  <span>Emergency Contact</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="default">Optional</Badge>
                  <span>Room Preference</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="success">Required</Badge>
                  <span>Joining Date</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="default">Optional</Badge>
                  <span>Profile Photo</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="warning">Optional</Badge>
                  <span>Aadhaar (Masked)</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="default">Optional</Badge>
                  <span>Documents Upload</span>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="existing-tenant">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="success">Required</Badge>
                  <span>Full Name</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="success">Required</Badge>
                  <span>Registered Phone</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="default">Optional</Badge>
                  <span>Updated Email</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="default">Optional</Badge>
                  <span>Updated Address</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="default">Optional</Badge>
                  <span>Updated Emergency Contact</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="default">Optional</Badge>
                  <span>New Documents</span>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="daily-guest">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="success">Required</Badge>
                  <span>Full Name</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="success">Required</Badge>
                  <span>Mobile Number</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="default">Optional</Badge>
                  <span>Email Address</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="success">Required</Badge>
                  <span>Check-in Date & Time</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="success">Required</Badge>
                  <span>Check-out Date & Time</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="success">Required</Badge>
                  <span>Daily Rate</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="default">Optional</Badge>
                  <span>ID Document</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="default">Optional</Badge>
                  <span>Profile Photo</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Badge variant="default">Optional</Badge>
                  <span>Advance Payment</span>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Recent Scans */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent QR Scans</CardTitle>
          <Button variant="ghost" size="sm">View All</Button>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date & Time</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentScans.map((scan, i) => (
                <TableRow key={i} className="table-row-hover">
                  <TableCell>{scan.date}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{scan.type}</Badge>
                  </TableCell>
                  <TableCell className="font-medium">{scan.name}</TableCell>
                  <TableCell>
                    <Badge variant={
                      scan.status === 'approved' ? 'success' :
                      scan.status === 'checked_in' ? 'info' :
                      scan.status === 'checked_out' ? 'success' :
                      'warning'
                    }>
                      {scan.status.replace('_', ' ')}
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

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';