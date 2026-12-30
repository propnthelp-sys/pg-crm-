'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/hooks/use-toast';
import { createWorkspace } from '@/actions/workspace';
import { Home, Building2, User, Mail, Phone, MapPin, ArrowRight, ArrowLeft, CheckCircle, Loader2 } from 'lucide-react';

const steps = [
  { id: 'basic', title: 'Basic Info', icon: Home, description: 'PG name and unique URL' },
  { id: 'owner', title: 'Owner Details', icon: User, description: 'Your contact information' },
  { id: 'location', title: 'Location', icon: MapPin, description: 'PG address details' },
  { id: 'structure', title: 'Structure', icon: Building2, description: 'Buildings and PG type' },
];

const pgTypes = [
  { value: 'men', label: 'Men\'s PG', description: 'Exclusively for male tenants' },
  { value: 'women', label: 'Women\'s PG', description: 'Exclusively for female tenants' },
  { value: 'co-living', label: 'Co-living', description: 'Mixed gender, shared spaces' },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = React.useState(0);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formData, setFormData] = React.useState({
    name: '',
    slug: '',
    ownerName: '',
    ownerPhone: '',
    ownerEmail: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    buildingsCount: 1,
    pgType: 'co-living',
    description: '',
  });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [slugAvailable, setSlugAvailable] = React.useState<boolean | null>(null);
  const [checkingSlug, setCheckingSlug] = React.useState(false);

  const validateStep = () => {
    const newErrors: Record<string, string> = {};
    const step = steps[currentStep];

    switch (step.id) {
      case 'basic':
        if (!formData.name.trim()) newErrors.name = 'PG name is required';
        if (!formData.slug.trim()) newErrors.slug = 'Slug is required';
        else if (!/^[a-z0-9-]+$/.test(formData.slug)) newErrors.slug = 'Slug can only contain lowercase letters, numbers, and hyphens';
        else if (formData.slug.length < 2) newErrors.slug = 'Slug must be at least 2 characters';
        break;
      case 'owner':
        if (!formData.ownerName.trim()) newErrors.ownerName = 'Owner name is required';
        if (!formData.ownerPhone.trim()) newErrors.ownerPhone = 'Phone number is required';
        else if (!/^\+?[\d\s-]{10,}$/.test(formData.ownerPhone)) newErrors.ownerPhone = 'Invalid phone number';
        if (!formData.ownerEmail.trim()) newErrors.ownerEmail = 'Email is required';
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.ownerEmail)) newErrors.ownerEmail = 'Invalid email format';
        break;
      case 'location':
        if (!formData.address.trim()) newErrors.address = 'Address is required';
        if (!formData.city.trim()) newErrors.city = 'City is required';
        if (!formData.state.trim()) newErrors.state = 'State is required';
        if (!formData.pincode.trim()) newErrors.pincode = 'PIN code is required';
        else if (!/^\d{6}$/.test(formData.pincode)) newErrors.pincode = 'PIN code must be 6 digits';
        break;
      case 'structure':
        if (formData.buildingsCount < 1) newErrors.buildingsCount = 'At least 1 building required';
        break;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (field: string, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
    
    // Check slug availability on blur
    if (field === 'slug' && value && /^[a-z0-9-]+$/.test(String(value))) {
      checkSlugAvailability(String(value));
    }
  };

  const checkSlugAvailability = async (slug: string) => {
    setCheckingSlug(true);
    setSlugAvailable(null);
    try {
      const response = await fetch(`/api/check-slug?slug=${encodeURIComponent(slug)}`);
      const data = await response.json();
      setSlugAvailable(data.available);
    } catch {
      setSlugAvailable(null);
    } finally {
      setCheckingSlug(false);
    }
  };

  const handleNext = () => {
    if (validateStep()) {
      if (currentStep < steps.length - 1) {
        setCurrentStep(prev => prev + 1);
      }
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep()) return;

    setIsSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(formData).forEach(([key, value]) => {
        fd.append(key, String(value));
      });

      const result = await createWorkspace(fd);
      
      if (result.error) {
        toast({ title: 'Setup failed', description: result.error, variant: 'destructive' });
        return;
      }

      toast({ title: 'PG Created!', description: 'Your PG workspace has been set up successfully.' });
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      toast({ title: 'Error', description: 'An unexpected error occurred', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentStepData = steps[currentStep];
  const isLastStep = currentStep === steps.length - 1;

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-secondary/5">
      {/* Progress Bar */}
      <div className="border-b bg-background/95 backdrop-blur sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <React.Fragment key={step.id}>
                <div className="flex flex-col items-center">
                  <div className={`relative flex h-10 w-10 items-center justify-center rounded-full text-sm font-medium transition-all ${
                    index < currentStep 
                      ? 'bg-primary text-primary-foreground' 
                      : index === currentStep 
                        ? 'bg-primary/20 text-primary border-2 border-primary' 
                        : 'bg-muted text-muted-foreground'
                  }`}>
                    {index < currentStep ? (
                      <CheckCircle className="h-5 w-5" />
                    ) : (
                      <step.icon className="h-5 w-5" />
                    )}
                  </div>
                  <span className={`mt-1 text-xs font-medium ${index <= currentStep ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {step.title}
                  </span>
                </div>
                {index < steps.length - 1 && (
                  <div className={`flex-1 h-1 mx-2 rounded ${index < currentStep ? 'bg-primary' : 'bg-muted'}`} />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold tracking-tight">Set up your PG</h1>
          <p className="text-muted-foreground mt-2">
            Step {currentStep + 1} of {steps.length}: {currentStepData.title}
          </p>
          <p className="text-sm text-muted-foreground mt-1">{currentStepData.description}</p>
        </div>

        <Card className="shadow-xl">
          <CardContent className="p-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Step Content */}
              {currentStepData.id === 'basic' && (
                <div className="space-y-4" data-step="basic">
                  <div className="space-y-2">
                    <Label htmlFor="name">PG Name</Label>
                    <Input
                      id="name"
                      placeholder="e.g., Green Valley PG"
                      value={formData.name}
                      onChange={e => handleInputChange('name', e.target.value)}
                      error={errors.name}
                      disabled={isSubmitting}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="slug">Unique URL Slug</Label>
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-2 bg-muted rounded-lg text-sm text-muted-foreground">
                        {window.location.origin}/
                      </span>
                      <Input
                        id="slug"
                        placeholder="green-valley-pg"
                        value={formData.slug}
                        onChange={e => handleInputChange('slug', e.target.value)}
                        onBlur={e => checkSlugAvailability(e.target.value)}
                        className="flex-1"
                        error={errors.slug}
                        disabled={isSubmitting || checkingSlug}
                      />
                      {checkingSlug && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                      {slugAvailable === true && <CheckCircle className="h-4 w-4 text-green-600" />}
                      {slugAvailable === false && <span className="text-red-600">Taken</span>}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      This will be your PG's unique URL. Lowercase letters, numbers, and hyphens only.
                    </p>
                  </div>
                </div>
              )}

              {currentStepData.id === 'owner' && (
                <div className="space-y-4" data-step="owner">
                  <div className="space-y-2">
                    <Label htmlFor="ownerName">Owner Full Name</Label>
                    <Input
                      id="ownerName"
                      placeholder="Your full name"
                      value={formData.ownerName}
                      onChange={e => handleInputChange('ownerName', e.target.value)}
                      error={errors.ownerName}
                      disabled={isSubmitting}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ownerPhone">Phone Number</Label>
                    <Input
                      id="ownerPhone"
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={formData.ownerPhone}
                      onChange={e => handleInputChange('ownerPhone', e.target.value)}
                      error={errors.ownerPhone}
                      disabled={isSubmitting}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ownerEmail">Email Address</Label>
                    <Input
                      id="ownerEmail"
                      type="email"
                      placeholder="owner@example.com"
                      value={formData.ownerEmail}
                      onChange={e => handleInputChange('ownerEmail', e.target.value)}
                      error={errors.ownerEmail}
                      disabled={isSubmitting}
                    />
                  </div>
                </div>
              )}

              {currentStepData.id === 'location' && (
                <div className="space-y-4" data-step="location">
                  <div className="space-y-2">
                    <Label htmlFor="address">Full Address</Label>
                    <Input
                      id="address"
                      placeholder="Building name, street, area"
                      value={formData.address}
                      onChange={e => handleInputChange('address', e.target.value)}
                      error={errors.address}
                      disabled={isSubmitting}
                    />
                  </div>
                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="space-y-2">
                      <Label htmlFor="city">City</Label>
                      <Input
                        id="city"
                        placeholder="City"
                        value={formData.city}
                        onChange={e => handleInputChange('city', e.target.value)}
                        error={errors.city}
                        disabled={isSubmitting}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="state">State</Label>
                      <Input
                        id="state"
                        placeholder="State"
                        value={formData.state}
                        onChange={e => handleInputChange('state', e.target.value)}
                        error={errors.state}
                        disabled={isSubmitting}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="pincode">PIN Code</Label>
                      <Input
                        id="pincode"
                        placeholder="123456"
                        value={formData.pincode}
                        onChange={e => handleInputChange('pincode', e.target.value)}
                        error={errors.pincode}
                        disabled={isSubmitting}
                      />
                    </div>
                  </div>
                </div>
              )}

              {currentStepData.id === 'structure' && (
                <div className="space-y-4" data-step="structure">
                  <div className="space-y-2">
                    <Label htmlFor="buildingsCount">Number of Buildings</Label>
                    <Select
                      value={String(formData.buildingsCount)}
                      onValueChange={v => handleInputChange('buildingsCount', parseInt(v))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
                          <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>PG Type</Label>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {pgTypes.map(type => (
                        <Button
                          key={type.value}
                          type="button"
                          variant={formData.pgType === type.value ? 'default' : 'outline'}
                          className="h-20 flex flex-col items-center gap-2 text-left"
                          onClick={() => handleInputChange('pgType', type.value)}
                        >
                          {type.value === 'men' && <span className="text-3xl">👨</span>}
                          {type.value === 'women' && <span className="text-3xl">👩</span>}
                          {type.value === 'co-living' && <span className="text-3xl">👥</span>}
                          <span className="font-medium">{type.label}</span>
                          <span className="text-xs text-muted-foreground">{type.description}</span>
                        </Button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description">Description (Optional)</Label>
                    <Input
                      id="description"
                      placeholder="Brief description of your PG..."
                      value={formData.description}
                      onChange={e => handleInputChange('description', e.target.value)}
                      disabled={isSubmitting}
                    />
                  </div>
                </div>
              )}

              {/* Navigation Buttons */}
              <div className="flex justify-between pt-4 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleBack}
                  disabled={currentStep === 0 || isSubmitting}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back
                </Button>
                {isLastStep ? (
                  <Button type="submit" loading={isSubmitting} className="w-full sm:w-auto">
                    Create PG Workspace
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                ) : (
                  <Button type="button" onClick={handleNext} disabled={isSubmitting}>
                    Next
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}