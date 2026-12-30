'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  LayoutDashboard,
  Users,
  UserPlus,
  Building2,
  CreditCard,
  QrCode,
  BarChart3,
  UserCog,
  HardDrive,
  Settings,
  ChevronLeft,
  ChevronRight,
  Home,
  Bed,
  Wallet,
  FileText,
  ClipboardList,
  Download,
} from 'lucide-react';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Tenants', href: '/dashboard/tenants', icon: Users },
  { name: 'Daily Guests', href: '/dashboard/daily-guests', icon: UserPlus },
  { name: 'Rooms & Beds', href: '/dashboard/rooms', icon: Bed },
  { name: 'Payments & Rent', href: '/dashboard/payments', icon: Wallet },
  { name: 'Registrations', href: '/dashboard/registrations', icon: ClipboardList },
  { name: 'Import Tenants', href: '/dashboard/import', icon: Download },
  { name: 'QR Registration', href: '/dashboard/qr', icon: QrCode },
  { name: 'Reports', href: '/dashboard/reports', icon: BarChart3 },
  { name: 'Staff', href: '/dashboard/staff', icon: UserCog },
  { name: 'Google Drive', href: '/dashboard/google-drive', icon: HardDrive },
  { name: 'Settings', href: '/dashboard/settings', icon: Settings },
];

interface SidebarProps {
  isCollapsed?: boolean;
  onToggle?: () => void;
}

export function Sidebar({ isCollapsed = false, onToggle }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        'fixed left-0 top-0 z-40 h-screen border-r bg-sidebar transition-all duration-300',
        isCollapsed ? 'w-16' : 'w-64'
      )}
      aria-label="Main navigation"
    >
      <div className="flex h-full flex-col">
        {/* Logo */}
        <div className={cn('flex h-16 items-center justify-center border-b px-4', isCollapsed && 'justify-center')}>
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <Home className="h-5 w-5 text-primary-foreground" />
            </div>
            {!isCollapsed && (
              <span className="font-display text-xl font-bold text-sidebar-foreground">
                PG-CRM
              </span>
            )}
          </Link>
        </div>

        {/* Navigation */}
        <ScrollArea className="flex-1 sidebar-scroll p-3" aria-label="Navigation menu">
          <nav className="space-y-1" aria-label="Main">
            <ul className="space-y-1" role="list">
              {navigation.map((item) => {
                const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
                return (
                  <li key={item.name}>
                    <Link
                      href={item.href}
                      className={cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                          : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground',
                        isCollapsed && 'justify-center px-2'
                      )}
                      aria-current={isActive ? 'page' : undefined}
                      title={isCollapsed ? item.name : undefined}
                    >
                      <item.icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
                      {!isCollapsed && <span>{item.name}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </ScrollArea>

        {/* Collapse toggle */}
        <div className="border-t p-3">
          <Button
            variant="ghost"
            className="w-full justify-center"
            onClick={onToggle}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!isCollapsed}
          >
            {isCollapsed ? (
              <ChevronRight className="h-5 w-5" />
            ) : (
              <ChevronLeft className="h-5 w-5" />
            )}
          </Button>
        </div>
      </div>
    </aside>
  );
}