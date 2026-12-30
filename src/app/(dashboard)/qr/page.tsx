'use client';

import * as React from 'react';
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { getWorkspace, updateWorkspaceSettings } from '@/actions/workspace';
import { generateRegistrationQRCode } from '@/lib/qr/generator';
import { 
  QrCode, 
  Download, 
  Copy, 
  ExternalLink, 
  RefreshCw, 
  Settings, 
  Shield, 
  Smartphone,
  FileText,
  Image,
  Printer,
  CheckCircle,
  Loader2,
  AlertCircle,
} from 'lucide-react';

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

export default function QRRegistrationPage() {
  const [workspace, setWorkspace] = useState<any>(null);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrSvg, setQrSvg] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [registrationEnabled, setRegistrationEnabled] = useState(true);
  const [activeTab, setActiveTab] = useState<'qr' | 'form' | 'stats'>('qr');

  React.useEffect(() => {
    loadWorkspace();
  }, []);

  const loadWorkspace = async () => {
    try {
      const result = await getWorkspace();
      if (result.workspace) {
        setWorkspace(result.workspace);
        setQrCodeUrl(result.workspace.qr_code_data || '');
        setRegistrationEnabled(result.workspace.settings?.allow_registration !== false);
        
        // Generate QR code if we have a URL
        if (result.workspace.qr_code_data) {
          generateQRCode(result.workspace.qr_code_data);
        } else if (result.workspace.slug) {
          // Generate URL from slug
          const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
          const url = `${baseUrl}/register/${result.workspace.slug}`;
          setQrCodeUrl(url);
          generateQRCode(url);
        }
      }
    } catch (error) {
      console.error('Failed to load workspace:', error);
    }
  };

  const generateQRCode = async (url: string) => {
    setIsGenerating(true);
    try {
      const response = await fetch(`/api/qr/generate?slug=${workspace?.slug}&format=json`);
      if (response.ok) {
        const data = await response.json();
        if (data.qrDataUrl) setQrDataUrl(data.qrDataUrl);
        if (data.qrSvg) setQrSvg(data.qrSvg);
        if (data.qrCodeData) setQrCodeUrl(data.qrCodeData);
      } else {
        // Fallback to client-side generation
        const qrResult = await generateRegistrationQRCode(url);
        setQrDataUrl(qrResult.dataUrl);
        setQrSvg(qrResult.svg);
      }
    } catch (error) {
      console.error('QR generation error:', error);
      // Fallback to client-side
      const qrResult = await generateRegistrationQRCode(url);
      setQrDataUrl(qrResult.dataUrl);
      setQrSvg(qrResult.svg);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegenerate = async () => {
    if (!workspace?.slug) return;
    setIsGenerating(true);
    try {
      const response = await fetch('/api/qr/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: workspace.slug, regenerate: true }),
      });
      if (response.ok) {
        const data = await response.json();
        if (data.qrDataUrl) setQrDataUrl(data.qrDataUrl);
        if (data.qrSvg) setQrSvg(data.qrSvg);
        if (data.registrationUrl) setQrCodeUrl(data.registrationUrl);
        toast({ title: 'QR Code Regenerated', description: 'Your QR code has been updated.' });
      } else {
        const error = await response.json();
        toast({ title: 'Error', description: error.error || 'Failed to regenerate QR code', variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to regenerate QR code', variant: 'destructive' });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyLink = async () => {
    if (!qrCodeUrl) return;
    try {
      await navigator.clipboard.writeText(qrCodeUrl);
      setIsCopying(true);
      toast({ title: 'Copied!', description: 'Registration link copied to clipboard.' });
      setTimeout(() => setIsCopying(false), 2000);
    } catch {
      toast({ title: 'Error', description: 'Failed to copy link', variant: 'destructive' });
    }
  };

  const handleDownloadPNG = () => {
    if (!qrDataUrl) {
      toast({ title: 'Error', description: 'No QR code to download', variant: 'destructive' });
      return;
    }
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${workspace?.slug || 'pg'}-qr-code.png`;
    link.click();
    toast({ title: 'Downloaded', description: 'QR code PNG downloaded.' });
  };

  const handleDownloadSVG = () => {
    if (!qrSvg) {
      toast({ title: 'Error', description: 'No QR code to download', variant: 'destructive' });
      return;
    }
    const blob = new Blob([qrSvg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${workspace?.slug || 'pg'}-qr-code.svg`;
    link.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Downloaded', description: 'QR code SVG downloaded.' });
  };

  const handleDownloadPDF = async () => {
    if (!qrDataUrl) {
      toast({ title: 'Error', description: 'No QR code to download', variant: 'destructive' });
      return;
    }
    try {
      const response = await fetch(`/api/qr/pdf?slug=${workspace?.slug}`);
      if (response.ok) {
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${workspace?.slug || 'pg'}-qr-code.pdf`;
        link.click();
        URL.revokeObjectURL(url);
        toast({ title: 'Downloaded', description: 'QR code PDF downloaded.' });
      } else {
        // Fallback: create simple PDF client-side
        toast({ title: 'Coming Soon', description: 'PDF generation will be available soon.' });
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to download PDF', variant: 'destructive' });
    }
  };

  const handleTestRegistration = () => {
    if (qrCodeUrl) {
      window.open(qrCodeUrl, '_blank');
    }
  };

  const handleRegistrationToggle = async (checked: boolean) => {
    setRegistrationEnabled(checked);
    try {
      await updateWorkspaceSettings({ allow_registration: checked });
      toast({ 
        title: checked ? 'Registration Enabled' : 'Registration Disabled', 
        description: checked 
          ? 'Users can now scan the QR code to register.' 
          : 'QR code registration is now disabled.' 
      });
    } catch {
      setRegistrationEnabled(!checked);
      toast({ title: 'Error', description: 'Failed to update setting', variant: 'destructive' });
    }
  };

  const handleFormFieldToggle = async (field: string, checked: boolean) => {
    // This would update the workspace settings with form field configuration
    console.log('Form field toggle:', field, checked);
  };

  if (!workspace) {
    return (
      <div className="space-y-6 page-transition">
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const registrationUrl = qrCodeUrl || `${baseUrl}/register/${workspace.slug}`;

  return (
    <div className="space-y-6 page-transition">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">QR Registration</h1>
          <p className="text-muted-foreground">Manage your PG's unique QR code for tenant and guest registration</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setActiveTab('form')}>
          <Settings className="mr-2 h-4 w-4" />
          Configure Form
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="qr">QR Code</TabsTrigger>
          <TabsTrigger value="form">Form Fields</TabsTrigger>
          <TabsTrigger value="stats">Statistics</TabsTrigger>
        </TabsList>

        {/* QR Code Tab */}
        <TabsContent value="qr" className="space-y-6">
          {/* QR Code Display */}
          <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Your PG Registration QR Code</CardTitle>
                  <CardDescription>
                    Share this QR code with prospective tenants and guests. They can scan it to register instantly.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Label className="flex items-center gap-2 cursor-pointer">
                    <Switch
                      checked={registrationEnabled}
                      onCheckedChange={handleRegistrationToggle}
                      disabled={isGenerating}
                    />
                    <span className="text-sm font-medium">Enable Registration</span>
                  </Label>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
                <div className="flex flex-col items-center sm:items-start gap-4 w-full">
                  <div className="relative">
                    {isGenerating ? (
                      <div className="h-64 w-64 flex items-center justify-center bg-muted/50 rounded-lg border">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
                      </div>
                    ) : qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="PG Registration QR Code"
                        className="h-64 w-64 rounded-lg border bg-white p-4 shadow-sm"
                      )
                    : (
                      <div className="h-64 w-64 flex items-center justify-center bg-muted/50 rounded-lg border">
                        <QrCode className="h-16 w-16 text-muted-foreground/50" />
                      </div>
                    )}
                    <div className="absolute -bottom-3 -right-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg">
                      <QrCode className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span>Unique Code: </span>
                    <code className="px-2 py-1 bg-background rounded font-mono text-xs">
                      {workspace?.slug?.toUpperCase() || 'PG-XXXX'}
                    </code>
                  </div>
                </div>
                <div className="flex flex-col gap-3 w-full sm:w-auto">
                  <Button className="w-full sm:w-auto" size="lg" onClick={handleDownloadPNG} disabled={!qrDataUrl || isGenerating}>
                    <Download className="mr-2 h-4 w-4" />
                    Download PNG
                  </Button>
                  <Button variant="outline" className="w-full sm:w-auto" onClick={handleDownloadSVG} disabled={!qrSvg || isGenerating}>
                    <Image className="mr-2 h-4 w-4" />
                    Download SVG
                  </Button>
                  <Button variant="outline" className="w-full sm:w-auto" onClick={handleDownloadPDF} disabled={!qrDataUrl || isGenerating}>
                    <FileText className="mr-2 h-4 w-4" />
                    Download PDF
                  </Button>
                  <Button variant="outline" className="w-full sm:w-auto" onClick={handleTestRegistration} disabled={isGenerating}>
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Test Registration
                  </Button>
                  <Button variant="outline" className="w-full sm:w-auto" onClick={handleRegenerate} loading={isGenerating}>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Regenerate QR
                  </Button>
                </div>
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
                  value={registrationUrl}
                  className="flex-1 font-mono text-sm"
                />
                <Button variant="outline" onClick={handleCopyLink} disabled={isCopying}>
                  {isCopying ? (
                    <>
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="mr-2 h-4 w-4" />
                      Copy
                    </>
                  )}
                </Button>
                <Button variant="outline" onClick={handleTestRegistration}>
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
        </TabsContent>

        {/* Form Configuration Tab */}
        <TabsContent value="form" className="space-y-6">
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
                    {[
                      { label: 'Full Name', required: true },
                      { label: 'Mobile Number', required: true },
                      { label: 'Email Address', required: false },
                      { label: 'Permanent Address', required: false },
                      { label: 'Emergency Contact', required: true },
                      { label: 'Room Preference', required: false },
                      { label: 'Joining Date', required: true },
                      { label: 'Monthly Rent', required: true },
                      { label: 'Security Deposit', required: false },
                      { label: 'Advance Payment', required: false },
                      { label: 'Profile Photo', required: false },
                      { label: 'Aadhaar (Masked)', required: false },
                      { label: 'Documents Upload', required: false },
                    ].map((field) => (
                      <div key={field.label} className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                        <Badge variant={field.required ? 'success' : 'default'}>{field.required ? 'Required' : 'Optional'}</Badge>
                        <span>{field.label}</span>
                      </div>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="existing-tenant">
                  <div className="grid gap-4 md:grid-cols-2">
                    {[
                      { label: 'Full Name', required: true },
                      { label: 'Registered Phone', required: true },
                      { label: 'Updated Email', required: false },
                      { label: 'Updated Address', required: false },
                      { label: 'Updated Emergency Contact', required: false },
                      { label: 'New Documents', required: false },
                    ].map((field) => (
                      <div key={field.label} className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                        <Badge variant={field.required ? 'success' : 'default'}>{field.required ? 'Required' : 'Optional'}</Badge>
                        <span>{field.label}</span>
                      </div>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="daily-guest">
                  <div className="grid gap-4 md:grid-cols-2">
                    {[
                      { label: 'Full Name', required: true },
                      { label: 'Mobile Number', required: true },
                      { label: 'Email Address', required: false },
                      { label: 'Check-in Date & Time', required: true },
                      { label: 'Check-out Date & Time', required: true },
                      { label: 'Daily Rate', required: true },
                      { label: 'ID Document', required: false },
                      { label: 'Profile Photo', required: false },
                      { label: 'Advance Payment', required: false },
                    ].map((field) => (
                      <div key={field.label} className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                        <Badge variant={field.required ? 'success' : 'default'}>{field.required ? 'Required' : 'Optional'}</Badge>
                        <span>{field.label}</span>
                      </div>
                    ))}
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* Security Note */}
          <Card className="border-yellow-500/30 bg-yellow-50/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-yellow-800">
                <AlertCircle className="h-5 w-5" />
                Security & Privacy
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-yellow-700">
              <p>• QR codes contain only the public registration URL - no sensitive data</p>
              <p>• Existing tenant updates require manual owner approval - no OTP, no auto-disclosure</p>
              <p>• Aadhaar numbers are masked (only last 4 digits stored) and require explicit consent</p>
              <p>• All documents are uploaded to the PG owner's private Google Drive</p>
              <p>• Daily guest personal data is auto-deleted 24 hours after checkout</p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Statistics Tab */}
        <TabsContent value="stats" className="space-y-6">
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
        </TabsContent>
      </Tabs>
    </div>
  );
}