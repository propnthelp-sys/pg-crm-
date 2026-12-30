'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Building2, Bell, Shield, Palette, Key, Database, Trash2, Save, Loader2 } from 'lucide-react';

export default function SettingsPage() {
  const [activeTab, setActiveTab] = React.useState('general');
  const [saving, setSaving] = React.useState(false);

  const handleSave = async () => {
    setSaving(true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    setSaving(false);
  };

  return (
    <div className="space-y-6 page-transition">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground">Manage your PG configuration and preferences</p>
        </div>
        <Button onClick={handleSave} disabled={saving}>
          <Save className="mr-2 h-4 w-4" />
          {saving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            'Save Changes'
          )}
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="rent">Rent & Payments</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="advanced">Advanced</TabsTrigger>
        </TabsList>

        {/* General Settings */}
        <TabsContent value="general" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>PG Information</CardTitle>
              <CardDescription>Basic information about your PG</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="pg-name">PG Name</Label>
                  <Input id="pg-name" defaultValue="My PG" placeholder="Enter PG name" />
                </div>
                <div>
                  <Label htmlFor="pg-slug">Slug / Subdomain</Label>
                  <Input id="pg-slug" defaultValue="my-pg" placeholder="my-pg" />
                </div>
                <div>
                  <Label htmlFor="pg-phone">Phone Number</Label>
                  <Input id="pg-phone" type="tel" defaultValue="+91 98765 43210" placeholder="Contact number" />
                </div>
                <div>
                  <Label htmlFor="pg-email">Email Address</Label>
                  <Input id="pg-email" type="email" defaultValue="contact@mypg.com" placeholder="contact@mypg.com" />
                </div>
                <div className="md:col-span-2">
                  <Label htmlFor="pg-address">Address</Label>
                  <Input id="pg-address" defaultValue="123 Main Street, City, State 12345" placeholder="Full address" />
                </div>
                <div>
                  <Label htmlFor="pg-gst">GST Number</Label>
                  <Input id="pg-gst" placeholder="GSTIN (optional)" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Rent Configuration</CardTitle>
              <CardDescription>Default rent settings for new tenants</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <Label htmlFor="rent-due-day">Rent Due Day</Label>
                  <Select defaultValue="1" onValueChange={(v) => {}}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                        <SelectItem key={day} value={day.toString()}>{day}{day === 1 ? 'st' : day === 2 ? 'nd' : day === 3 ? 'rd' : 'th'}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="late-fee">Late Fee Amount</Label>
                  <Input id="late-fee" type="number" defaultValue="500" placeholder="0" />
                </div>
                <div>
                  <Label htmlFor="grace-days">Grace Period (days)</Label>
                  <Input id="grace-days" type="number" defaultValue="5" placeholder="5" />
                </div>
                <div>
                  <Label htmlFor="currency">Currency</Label>
                  <Select defaultValue="INR">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="INR">₹ Indian Rupee</SelectItem>
                      <SelectItem value="USD">$ US Dollar</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="timezone">Timezone</Label>
                  <Select defaultValue="Asia/Kolkata">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Asia/Kolkata">Asia/Kolkata (IST)</SelectItem>
                      <SelectItem value="UTC">UTC</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Rent & Payments */}
        <TabsContent value="rent" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Payment Methods</CardTitle>
              <CardDescription>Enable/disable payment methods for tenants</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { id: 'cash', name: 'Cash', enabled: true },
                { id: 'upi', name: 'UPI', enabled: true },
                { id: 'bank', name: 'Bank Transfer', enabled: true },
                { id: 'card', name: 'Card', enabled: false },
                { id: 'wallet', name: 'Digital Wallet', enabled: false },
              ].map((method) => (
                <div key={method.id} className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      {method.id === 'cash' && <span className="text-xl">💵</span>}
                      {method.id === 'upi' && <span className="text-xl">📱</span>}
                      {method.id === 'bank' && <span className="text-xl">🏦</span>}
                      {method.id === 'card' && <span className="text-xl">💳</span>}
                      {method.id === 'wallet' && <span className="text-xl">👛</span>}
                    </div>
                    <span className="font-medium">{method.name}</span>
                  </div>
                  <Switch defaultChecked={method.enabled} />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Receipt Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                <div>
                  <Label>Auto-generate Receipts</Label>
                  <p className="text-sm text-muted-foreground">Generate PDF receipts for all payments</p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                <div>
                  <Label>Email Receipts</Label>
                  <p className="text-sm text-muted-foreground">Send receipts via email</p>
                </div>
                <Switch />
              </div>
              <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                <div>
                  <Label>WhatsApp Receipts</Label>
                  <p className="text-sm text-muted-foreground">Send receipts via WhatsApp (requires integration)</p>
                </div>
                <Switch />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications */}
        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>Choose what notifications you want to receive</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { id: 'new_registration', name: 'New Registration', desc: 'When someone submits a registration form' },
                { id: 'payment_received', name: 'Payment Received', desc: 'When a payment is recorded' },
                { id: 'payment_overdue', name: 'Payment Overdue', desc: 'When rent is past due date' },
                { id: 'checkin_reminder', name: 'Check-in Reminder', desc: 'Daily guest check-in time approaching' },
                { id: 'checkout_reminder', name: 'Check-out Reminder', desc: 'Daily guest check-out time approaching' },
                { id: 'daily_summary', name: 'Daily Summary', desc: 'End of day occupancy and revenue summary' },
                { id: 'system_alerts', name: 'System Alerts', desc: 'Important system notifications' },
              ].map((notif) => (
                <div key={notif.id} className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                  <div>
                    <Label className="block">{notif.name}</Label>
                    <p className="text-sm text-muted-foreground">{notif.desc}</p>
                  </div>
                  <Switch defaultChecked={notif.id !== 'whatsapp_receipts'} />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Contact for Notifications</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="notify-email">Notification Email</Label>
                  <Input id="notify-email" type="email" placeholder="notifications@mypg.com" />
                </div>
                <div>
                  <Label htmlFor="whatsapp">WhatsApp Number</Label>
                  <Input id="whatsapp" type="tel" placeholder="+91 98765 43210" />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security */}
        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Access Control</CardTitle>
              <CardDescription>Manage who can access your PG workspace</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                <div>
                  <Label>Two-Factor Authentication</Label>
                  <p className="text-sm text-muted-foreground">Require 2FA for all staff members</p>
                </div>
                <Switch />
              </div>
              <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                <div>
                  <Label>Session Timeout</Label>
                  <p className="text-sm text-muted-foreground">Auto-logout after inactivity</p>
                </div>
                <Select defaultValue="30">
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="15">15 minutes</SelectItem>
                    <SelectItem value="30">30 minutes</SelectItem>
                    <SelectItem value="60">1 hour</SelectItem>
                    <SelectItem value="120">2 hours</SelectItem>
                    <SelectItem value="480">8 hours</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                <div>
                  <Label>Password Expiry</Label>
                  <p className="text-sm text-muted-foreground">Force password change periodically</p>
                </div>
                <Select defaultValue="90">
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="30">30 days</SelectItem>
                    <SelectItem value="60">60 days</SelectItem>
                    <SelectItem value="90">90 days</SelectItem>
                    <SelectItem value="180">180 days</SelectItem>
                    <SelectItem value="never">Never</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Data Privacy</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                <div>
                  <Label>Auto-delete Daily Guest Data</Label>
                  <p className="text-sm text-muted-foreground">Delete personal data 24h after checkout (legal minimum retained)</p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                <div>
                  <Label>Mask Aadhaar Numbers</Label>
                  <p className="text-sm text-muted-foreground">Show only last 4 digits in UI</p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                <div>
                  <Label>Audit Logging</Label>
                  <p className="text-sm text-muted-foreground">Log all admin actions for compliance</p>
                </div>
                <Switch defaultChecked />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Advanced */}
        <TabsContent value="advanced" className="space-y-6">
          <Card className="border-destructive/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive">
                <Trash2 className="h-5 w-5" />
                Danger Zone
              </CardTitle>
              <CardDescription>Irreversible actions - proceed with caution</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between p-4 rounded-lg bg-destructive/5 border-destructive/20">
                <div>
                  <Label className="text-destructive">Delete All Data</Label>
                  <p className="text-sm text-muted-foreground">Permanently delete all tenants, guests, payments, and documents. This cannot be undone.</p>
                </div>
                <Button variant="destructive">Delete Everything</Button>
              </div>

              <Separator />

              <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                <div>
                  <Label>Export All Data</Label>
                  <p className="text-sm text-muted-foreground">Download complete backup of your PG data (JSON + CSV)</p>
                </div>
                <Button variant="outline">
                  <Database className="mr-2 h-4 w-4" />
                  Export Backup
                </Button>
              </div>

              <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                <div>
                  <Label>Reset to Defaults</Label>
                  <p className="text-sm text-muted-foreground">Reset all settings to default values (keeps tenant data)</p>
                </div>
                <Button variant="outline" onClick={() => {}}>
                  Reset Settings
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>System Information</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 md:grid-cols-2">
                <div>
                  <dt className="text-sm text-muted-foreground">Version</dt>
                  <dd className="font-mono">1.0.0-beta</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Environment</dt>
                  <dd className="font-mono">Development</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Database</dt>
                  <dd className="font-mono">Supabase PostgreSQL</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Last Backup</dt>
                  <dd className="font-mono">Never</dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}