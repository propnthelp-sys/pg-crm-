'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/hooks/use-toast';
import { submitRegistration } from '@/actions/registration';
import { Home, User, UserPlus, Calendar, Clock, Building2, Shield, AlertCircle, CheckCircle, Loader2, Mail, Phone, MapPin, Camera } from 'lucide-react';

const registrationTypes = [
  {
    value: 'new_tenant',
    icon: UserPlus,
    title: 'New Tenant',
    description: 'I want to stay as a monthly tenant',
    color: 'bg-blue-100 text-blue-700 border-blue-200',
    hoverColor: 'hover:bg-blue-200',
  },
  {
    value: 'existing_tenant_update',
    icon: Shield,
    title: 'Already Staying Here',
    description: 'Update my profile or documents',
    color: 'bg-green-100 text-green-700 border-green-200',
    hoverColor: 'hover:bg-green-200',
  },
  {
    value: 'daily_guest',
    icon: Calendar,
    title: 'Daily Stay',
    description: 'Short-term stay (1-30 days)',
    color: 'bg-orange-100 text-orange-700 border-orange-200',
    hoverColor: 'hover:bg-orange-200',
  },
];

export default function RegistrationPage({ params }: { params: { slug: string } }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const slug = params.slug;
  const [selectedType, setSelectedType] = React.useState<'new_tenant' | 'existing_tenant_update' | 'daily_guest'>('new_tenant');
  const [step, setStep] = React.useState<'type' | 'form' | 'success'>('type');
  const [isLoading, setIsLoading] = React.useState(false);
  const [workspace, setWorkspace] = React.useState<{ name: string; settings: any } | null>(null);
  const [formData, setFormData] = React.useState<Record<string, any>>({});
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [documents, setDocuments] = React.useState<File[]>([]);

  React.useEffect(() => {
    fetchWorkspace();
  }, [slug]);

  const fetchWorkspace = async () => {
    try {
      const response = await fetch(`/api/register/workspace?slug=${slug}`);
      if (response.ok) {
        const data = await response.json();
        setWorkspace(data.workspace);
      }
    } catch {
      console.error('Failed to fetch workspace');
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    if (selectedType === 'new_tenant') {
      if (!formData.full_name?.trim()) newErrors.full_name = 'Full name is required';
      if (!formData.phone?.trim()) newErrors.phone = 'Phone number is required';
      else if (!/^\+?[\d\s-]{10,}$/.test(formData.phone)) newErrors.phone = 'Invalid phone number';
      if (!formData.joining_date) newErrors.joining_date = 'Joining date is required';
      if (!formData.monthly_rent || formData.monthly_rent <= 0) newErrors.monthly_rent = 'Monthly rent is required';
    }
    
    if (selectedType === 'existing_tenant_update') {
      if (!formData.full_name?.trim()) newErrors.full_name = 'Full name is required';
      if (!formData.phone?.trim()) newErrors.phone = 'Phone number is required';
    }
    
    if (selectedType === 'daily_guest') {
      if (!formData.full_name?.trim()) newErrors.full_name = 'Full name is required';
      if (!formData.phone?.trim()) newErrors.phone = 'Phone number is required';
      if (!formData.checkin_date) newErrors.checkin_date = 'Check-in date is required';
      if (!formData.checkin_time) newErrors.checkin_time = 'Check-in time is required';
      if (!formData.expected_checkout_date) newErrors.expected_checkout_date = 'Expected checkout date is required';
      if (!formData.expected_checkout_time) newErrors.expected_checkout_time = 'Expected checkout time is required';
      if (!formData.daily_rate || formData.daily_rate <= 0) newErrors.daily_rate = 'Daily rate is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsLoading(true);
    try {
      const fd = new FormData();
      fd.append('workspace_slug', slug);
      fd.append('type', selectedType);
      
      Object.entries(formData).forEach(([key, value]) => {
        if (value !== '' && value !== undefined && value !== null) {
          fd.append(key, String(value));
        }
      });

      // Add documents
      documents.forEach((doc, index) => {
        fd.append(`document_${doc.type}`, doc.file);
      });

      const result = await submitRegistration(fd);
      
      if (result.error) {
        toast({ title: 'Registration failed', description: result.error, variant: 'destructive' });
      } else {
        setStep('success');
        toast({ title: 'Registration submitted!', description: 'Your request is pending review by the PG owner.' });
      }
    } catch {
      toast({ title: 'Error', description: 'An unexpected error occurred', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
  };

  const handleDocumentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setDocuments(prev => [...prev, ...files.map(f => ({ file: f, type: 'other' }))]);
  };

  const removeDocument = (index: number) => {
    setDocuments(prev => prev.filter((_, i) => i !== index));
  };

  if (!workspace) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-secondary/5 flex items-center justify-center p-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    );
  }

  const pgName = workspace.name;
  const pgSettings = workspace.settings || {};

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-secondary/5 py-8 px-4">
      <div className="max-w-md mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 mb-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary">
              <Home className="h-7 w-7 text-primary-foreground" />
            </div>
            <span className="font-display text-2xl font-bold text-foreground">PG-CRM</span>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight mb-2">{pgName}</h1>
          <p className="text-muted-foreground">Select registration type to continue</p>
        </div>

        {step === 'type' && (
          <div className="space-y-4">
            {registrationTypes.map((type) => (
              <Button
                key={type.value}
                variant="outline"
                className={`w-full h-20 flex flex-col items-center gap-3 text-left p-6 ${type.color} ${type.hoverColor} transition-all border-2 ${selectedType === type.value ? 'border-primary bg-primary/5' : ''}`}
                onClick={() => setSelectedType(type.value)}
              >
                <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${type.color.replace('bg-', 'bg-').replace('text-', 'text-')}`.replace('border-', '')}>
                  <type.icon className="h-6 w-6" />
                </div>
                <div>
                  <p className="font-semibold text-lg">{type.title}</p>
                  <p className="text-sm text-muted-foreground">{type.description}</p>
                </div>
              </Button>
            ))}

            <Button 
              className="w-full mt-4" 
              size="lg" 
              onClick={() => setStep('form')}
              disabled={isLoading}
            >
              Continue
              <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            </Button>
          </div>
        )}

        {step === 'form' && (
          <Card className="overflow-hidden">
            <CardHeader className="pb-4">
              <CardTitle className="text-xl">{registrationTypes.find(t => t.value === selectedType)?.title}</CardTitle>
              <CardDescription>Fill in your details to submit a registration request</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Common Fields */}
                <div className="space-y-2">
                  <Label htmlFor="full_name">Full Name *</Label>
                  <Input
                    id="full_name"
                    value={formData.full_name || ''}
                    onChange={e => handleInputChange('full_name', e.target.value)}
                    placeholder="Enter your full name"
                    error={errors.full_name}
                    required
                    autoComplete="name"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number *</Label>
                  <Input
                    id="phone"
                    type="tel"
                    value={formData.phone || ''}
                    onChange={e => handleInputChange('phone', e.target.value)}
                    placeholder="+91 98765 43210"
                    error={errors.phone}
                    required
                    autoComplete="tel"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email || ''}
                    onChange={e => handleInputChange('email', e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                  />
                </div>

                {/* New Tenant Fields */}
                {selectedType === 'new_tenant' && (
                  <>
                    <Separator className="my-4" />
                    <h3 className="font-medium text-lg">Tenant Details</h3>
                    
                    <div className="space-y-2">
                      <Label htmlFor="permanent_address">Permanent Address</Label>
                      <Textarea
                        id="permanent_address"
                        value={formData.permanent_address || ''}
                        onChange={e => handleInputChange('permanent_address', e.target.value)}
                        placeholder="Your permanent residential address"
                        rows={3}
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="emergency_contact_name">Emergency Contact Name</Label>
                        <Input
                          id="emergency_contact_name"
                          value={formData.emergency_contact_name || ''}
                          onChange={e => handleInputChange('emergency_contact_name', e.target.value)}
                          placeholder="Emergency contact name"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="emergency_contact_phone">Emergency Contact Phone</Label>
                        <Input
                          id="emergency_contact_phone"
                          type="tel"
                          value={formData.emergency_contact_phone || ''}
                          onChange={e => handleInputChange('emergency_contact_phone', e.target.value)}
                          placeholder="+91 98765 43211"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="emergency_contact_relation">Relation</Label>
                      <Input
                        id="emergency_contact_relation"
                        value={formData.emergency_contact_relation || ''}
                        onChange={e => handleInputChange('emergency_contact_relation', e.target.value)}
                        placeholder="Mother, Father, Spouse, etc."
                      />
                    </div>

                    <Separator className="my-4" />
                    <h3 className="font-medium text-lg">Stay Details</h3>

                    <div className="space-y-2">
                      <Label htmlFor="joining_date">Joining Date *</Label>
                      <Input
                        id="joining_date"
                        type="date"
                        value={formData.joining_date || ''}
                        onChange={e => handleInputChange('joining_date', e.target.value)}
                        min={new Date().toISOString().split('T')[0]}
                        error={errors.joining_date}
                        required
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="monthly_rent">Monthly Rent (₹) *</Label>
                        <Input
                          id="monthly_rent"
                          type="number"
                          value={formData.monthly_rent || ''}
                          onChange={e => handleInputChange('monthly_rent', parseFloat(e.target.value) || 0)}
                          min="0"
                          step="100"
                          error={errors.monthly_rent}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="deposit_amount">Security Deposit (₹)</Label>
                        <Input
                          id="deposit_amount"
                          type="number"
                          value={formData.deposit_amount || ''}
                          onChange={e => handleInputChange('deposit_amount', parseFloat(e.target.value) || 0)}
                          min="0"
                          step="100"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="advance_paid">Advance Paid (₹)</Label>
                        <Input
                          id="advance_paid"
                          type="number"
                          value={formData.advance_paid || ''}
                          onChange={e => handleInputChange('advance_paid', parseFloat(e.target.value) || 0)}
                          min="0"
                          step="100"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="rent_due_day">Rent Due Day</Label>
                        <Select value={String(formData.rent_due_day || 1)} onValueChange={v => handleInputChange('rent_due_day', parseInt(v))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {Array.from({ length: 28 }, (_, i) => i + 1).map(day => (
                              <SelectItem key={day} value={String(day)}>{day}{day===1?'st':day===2?'nd':day===3?'rd':'th'}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="preferred_sharing">Preferred Sharing</Label>
                      <Select value={formData.preferred_sharing || ''} onValueChange={v => handleInputChange('preferred_sharing', v)}>
                        <SelectTrigger><SelectValue placeholder="No preference" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="single">Single Sharing</SelectItem>
                          <SelectItem value="double">Double Sharing</SelectItem>
                          <SelectItem value="triple">Triple Sharing</SelectItem>
                          <SelectItem value="quad">Four Sharing</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}

                {/* Existing Tenant Update Fields */}
                {selectedType === 'existing_tenant_update' && (
                  <>
                    <Separator className="my-4" />
                    <h3 className="font-medium text-lg">Profile Updates</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Enter the details you want to update. Leave blank to keep current values.
                    </p>
                    
                    <div className="space-y-2">
                      <Label htmlFor="permanent_address">Updated Permanent Address</Label>
                      <Textarea
                        id="permanent_address"
                        value={formData.permanent_address || ''}
                        onChange={e => handleInputChange('permanent_address', e.target.value)}
                        placeholder="Updated address (optional)"
                        rows={3}
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="emergency_contact_name">Updated Emergency Contact Name</Label>
                        <Input
                          id="emergency_contact_name"
                          value={formData.emergency_contact_name || ''}
                          onChange={e => handleInputChange('emergency_contact_name', e.target.value)}
                          placeholder="Updated name (optional)"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="emergency_contact_phone">Updated Emergency Contact Phone</Label>
                        <Input
                          id="emergency_contact_phone"
                          type="tel"
                          value={formData.emergency_contact_phone || ''}
                          onChange={e => handleInputChange('emergency_contact_phone', e.target.value)}
                          placeholder="Updated phone (optional)"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="emergency_contact_relation">Updated Relation</Label>
                      <Input
                        id="emergency_contact_relation"
                        value={formData.emergency_contact_relation || ''}
                        onChange={e => handleInputChange('emergency_contact_relation', e.target.value)}
                        placeholder="Updated relation (optional)"
                      />
                    </div>
                  </>
                )}

                {/* Daily Guest Fields */}
                {selectedType === 'daily_guest' && (
                  <>
                    <Separator className="my-4" />
                    <h3 className="font-medium text-lg">Stay Details</h3>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="checkin_date">Check-in Date *</Label>
                        <Input
                          id="checkin_date"
                          type="date"
                          value={formData.checkin_date || ''}
                          onChange={e => handleInputChange('checkin_date', e.target.value)}
                          min={new Date().toISOString().split('T')[0]}
                          error={errors.checkin_date}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="checkin_time">Check-in Time *</Label>
                        <Input
                          id="checkin_time"
                          type="time"
                          value={formData.checkin_time || ''}
                          onChange={e => handleInputChange('checkin_time', e.target.value)}
                          error={errors.checkin_time}
                          required
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="expected_checkout_date">Expected Checkout Date *</Label>
                        <Input
                          id="expected_checkout_date"
                          type="date"
                          value={formData.expected_checkout_date || ''}
                          onChange={e => handleInputChange('expected_checkout_date', e.target.value)}
                          min={new Date().toISOString().split('T')[0]}
                          error={errors.expected_checkout_date}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="expected_checkout_time">Expected Checkout Time *</Label>
                        <Input
                          id="expected_checkout_time"
                          type="time"
                          value={formData.expected_checkout_time || ''}
                          onChange={e => handleInputChange('expected_checkout_time', e.target.value)}
                          error={errors.expected_checkout_time}
                          required
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="daily_rate">Daily Rate (₹) *</Label>
                        <Input
                          id="daily_rate"
                          type="number"
                          value={formData.daily_rate || ''}
                          onChange={e => handleInputChange('daily_rate', parseFloat(e.target.value) || 0)}
                          min="0"
                          step="100"
                          error={errors.daily_rate}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="advance_paid">Advance Paid (₹)</Label>
                        <Input
                          id="advance_paid"
                          type="number"
                          value={formData.advance_paid || ''}
                          onChange={e => handleInputChange('advance_paid', parseFloat(e.target.value) || 0)}
                          min="0"
                          step="100"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="address">Current Address</Label>
                      <Textarea
                        id="address"
                        value={formData.address || ''}
                        onChange={e => handleInputChange('address', e.target.value)}
                        placeholder="Your current residential address"
                        rows={3}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="id_document_type">ID Document Type</Label>
                      <Select value={formData.id_document_type || ''} onValueChange={v => handleInputChange('id_document_type', v)}>
                        <SelectTrigger><SelectValue placeholder="Select document type" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="aadhaar">Aadhaar Card</SelectItem>
                          <SelectItem value="pan">PAN Card</SelectItem>
                          <SelectItem value="passport">Passport</SelectItem>
                          <SelectItem value="driving_license">Driving License</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="id_document_number">ID Document Number (Masked)</Label>
                      <Input
                        id="id_document_number"
                        value={formData.id_document_number || ''}
                        onChange={e => handleInputChange('id_document_number', e.target.value)}
                        placeholder="Last 4 digits only (e.g., ****1234)"
                      />
                    </div>
                  </>
                )}

                {/* Documents Upload */}
                <Separator className="my-4" />
                <div className="space-y-2">
                  <Label>Documents & Photo (Optional)</Label>
                  <p className="text-sm text-muted-foreground">
                    Upload profile photo, ID documents, or other supporting documents
                  </p>
                  <input
                    type="file"
                    multiple
                    accept="image/*,application/pdf"
                    onChange={handleDocumentChange}
                    className="w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-medium file:bg-primary/10 file:text-primary hover:file:bg-primary/20"
                  />
                  {documents.length > 0 && (
                    <div className="space-y-2">
                      {documents.map((doc, index) => (
                        <div key={index} className="flex items-center justify-between p-2 bg-muted/50 rounded-lg">
                          <span className="text-sm truncate max-w-[200px]">{doc.file.name}</span>
                          <Button type="button" variant="ghost" size="icon" onClick={() => removeDocument(index)}>
                            <span className="text-destructive">×</span>
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Consent */}
                <div className="space-y-2">
                  <div className="flex items-start space-x-3">
                    <Checkbox
                      id="consent"
                      checked={formData.consent}
                      onChange={e => handleInputChange('consent', e.target.checked)}
                      required
                    />
                    <div className="text-sm text-muted-foreground">
                      <Label htmlFor="consent" className="font-normal cursor-pointer">
                        I consent to the processing of my personal data for PG registration purposes and agree to the terms and conditions.
                      </Label>
                    </div>
                  </div>
                </div>

                <Button type="submit" className="w-full" size="lg" loading={isLoading}>
                  Submit Registration Request
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {step === 'success' && (
          <Card className="text-center py-12">
            <CardContent>
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-green-600 mx-auto mb-6">
                <CheckCircle className="h-8 w-8" />
              </div>
              <h2 className="text-2xl font-bold mb-2">Registration Submitted!</h2>
              <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                Your registration request has been submitted successfully. The PG owner will review your application and get back to you soon.
              </p>
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  You can check the status by scanning the QR code again.
                </p>
                <Button variant="outline" onClick={() => { setStep('type'); setFormData({}); }}>
                  Submit Another Request
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="text-center mt-8 text-sm text-muted-foreground">
          <p>Powered by PG-CRM</p>
        </div>
      </div>
    </div>
  );
}