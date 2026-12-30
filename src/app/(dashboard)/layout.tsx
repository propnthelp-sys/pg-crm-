import * as React from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { NotificationProvider } from '@/components/providers/notification-provider';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

async function getUserAndWorkspace() {
  const supabase = createServerSupabaseClient();
  
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { user: null, workspaceName: 'PG-CRM', userId: null };

  // Get user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, email, avatar_url, role')
    .eq('id', user.id)
    .single();

  // Get user's workspace
  const { data: member } = await supabase
    .from('pg_workspace_members')
    .select('workspace_id, role')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .single();

  let workspaceName = 'PG-CRM';
  if (member) {
    const { data: workspace } = await supabase
      .from('pg_workspaces')
      .select('name')
      .eq('id', member.workspace_id)
      .single();
    workspaceName = workspace?.name || 'PG-CRM';
  }

  return {
    user: {
      name: profile?.full_name || user.email?.split('@')[0] || 'User',
      email: profile?.email || user.email || '',
      avatar: profile?.avatar_url,
      role: profile?.role || 'staff',
    },
    workspaceName,
    userId: user.id,
  };
}

export default async function DashboardRootLayout({ children }: DashboardLayoutProps) {
  const { user, workspaceName, userId } = await getUserAndWorkspace();

  // Redirect to login if no user (middleware should handle this, but just in case)
  if (!user || !userId) {
    return React.createElement('div', null, 'Loading...');
  }

  return (
    <NotificationProvider userId={userId}>
      <DashboardLayout workspaceName={workspaceName} user={user} userId={userId}>
        {children}
      </DashboardLayout>
    </NotificationProvider>
  );
}