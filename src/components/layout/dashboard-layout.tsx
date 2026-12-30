'use client';

import * as React from 'react';
import { Sidebar } from './sidebar';
import { Header } from './header';
import { cn } from '@/lib/utils';

interface DashboardLayoutProps {
  children: React.ReactNode;
  workspaceName?: string;
  user?: {
    name: string;
    email: string;
    avatar?: string;
  } | null;
  userId?: string;
}

export function DashboardLayout({ children, workspaceName, user }: DashboardLayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState(false);

  const toggleSidebar = () => setIsSidebarOpen((prev) => !prev);
  const toggleSidebarCollapse = () => setIsSidebarCollapsed((prev) => !prev);

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile sidebar overlay */}
      <div
        className={cn(
          'fixed inset-0 z-30 bg-black/50 transition-opacity lg:hidden',
          isSidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        )}
        onClick={() => setIsSidebarOpen(false)}
        aria-hidden="true"
      />

      {/* Sidebar */}
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggle={toggleSidebarCollapse}
      />

      {/* Main content */}
      <div
        className={cn(
          'transition-all duration-300 lg:pl-64',
          isSidebarCollapsed ? 'lg:pl-16' : '',
          isSidebarOpen ? 'lg:pl-64' : ''
        )}
      >
        <Header
          onMenuClick={() => setIsSidebarOpen(true)}
          workspaceName={workspaceName}
          user={user}
          userId={userId}
        />
        <main className="p-4 lg:p-6" id="main-content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}