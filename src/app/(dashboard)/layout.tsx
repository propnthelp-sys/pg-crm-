'use client';

import * as React from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { createClient } from '@/lib/supabase/client';
import { getUser } from '@/lib/supabase/server';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default async function DashboardRootLayout({ children }: DashboardLayoutProps) {
  // In a real app, this would come from server-side auth
  // For now, using mock data for development
  const user = {
    name: 'Vinay Kumar Reddy',
    email: 'vinay@example.com',
    avatar: undefined,
  };

  const workspaceName = 'My PG';

  return (
    <DashboardLayout workspaceName={workspaceName} user={user}>
      {children}
    </DashboardLayout>
  );
}