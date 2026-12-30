'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import { Bell, BellRing, X, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { formatRelativeTime } from '@/lib/utils';
import { getUserNotifications, markNotificationsAsRead, markAllNotificationsAsRead } from '@/lib/notifications';
import { InAppNotification } from '@/lib/notifications';

interface NotificationBellProps {
  userId: string;
}

export function NotificationBell({ userId }: NotificationBellProps) {
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const fetchNotifications = async () => {
    setIsLoading(true);
    try {
      const [notifsResult, countResult] = await Promise.all([
        getUserNotifications(userId, { limit: 20 }),
        getUnreadNotificationCount(userId),
      ]);
      setNotifications(notifsResult);
      setUnreadCount(countResult);
    } catch {
      console.error('Failed to fetch notifications');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    // Poll for new notifications every 30 seconds
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [userId]);

  const handleMarkAsRead = async (notificationId: string) => {
    try {
      await markNotificationsAsRead([notificationId], userId);
      setNotifications(prev => prev.map(n => n.id === notificationId ? { ...n, read: true, read_at: new Date().toISOString() } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch {
      console.error('Failed to mark notification as read');
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await markAllNotificationsAsRead(userId);
      setNotifications(prev => prev.map(n => ({ ...n, read: true, read_at: new Date().toISOString() })));
      setUnreadCount(0);
    } catch {
      console.error('Failed to mark all notifications as read');
    }
  };

  const handleNotificationClick = (notification: InAppNotification) => {
    if (!notification.read) {
      handleMarkAsRead(notification.id);
    }
    // Handle navigation based on notification data
    if (notification.data?.url) {
      window.location.href = notification.data.url as string;
    }
    setIsOpen(false);
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'new_registration':
      case 'registration_approved':
      case 'registration_rejected':
        return '📋';
      case 'daily_guest_checkin':
      case 'daily_guest_checkout':
      case 'upcoming_checkout':
      case 'checkout_completed':
        return '🏠';
      case 'rent_due_reminder':
      case 'overdue_rent_reminder':
        return '💰';
      case 'payment_received':
        return '💳';
      case 'google_drive_error':
        return '☁️';
      case 'auto_checkout_completed':
      case 'data_cleanup_completed':
        return '🧹';
      default:
        return '🔔';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'border-l-4 border-red-500 bg-red-50';
      case 'high': return 'border-l-4 border-orange-500 bg-orange-50';
      case 'normal': return 'border-l-4 border-blue-500 bg-blue-50';
      case 'low': return 'border-l-4 border-gray-500 bg-gray-50';
      default: return 'border-l-4 border-gray-500 bg-gray-50';
    }
  };

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="icon"
        className="relative"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications'}
        aria-expanded={isOpen}
      >
        {unreadCount > 0 ? (
          <BellRing className="h-5 w-5 text-orange-500" />
        ) : (
          <Bell className="h-5 w-5" />
        )}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-xs text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </Button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />
          <div className="fixed right-4 top-16 z-50 w-96 max-h-[600px] bg-popover border shadow-lg rounded-lg overflow-hidden animate-in fade-in-0 zoom-in-95 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95">
            <CardHeader className="p-4 border-b flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                <CardTitle className="text-lg">Notifications</CardTitle>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <Button variant="ghost" size="sm" onClick={async () => { await markAllNotificationsAsRead(userId); fetchNotifications(); }}>
                    <Check className="mr-1 h-3 w-3" />
                    Mark all read
                  </Button>
                )}
                <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>

            <ScrollArea className="h-[400px]">
              {isLoading ? (
                <div className="p-8 text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
                </div>
              ) : notifications.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">
                  <Bell className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="font-medium">No notifications</p>
                  <p className="text-sm">You're all caught up!</p>
                </div>
              ) : (
                <div className="divide-y">
                  {notifications.map((notification) => (
                    <div
                      key={notification.id}
                      className={`p-4 ${getPriorityColor(notification.priority)} ${!notification.read ? 'bg-background' : 'bg-muted/30'} transition-colors cursor-pointer`}
                      onClick={() => handleNotificationClick(notification)}
                    >
                      <div className="flex items-start gap-3">
                        <span className="text-2xl mt-0.5">{getNotificationIcon(notification.type)}</span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className={`font-medium ${!notification.read ? 'text-foreground' : 'text-muted-foreground'}`}>
                              {notification.title}
                            </h4>
                            {!notification.read && (
                              <span className="flex h-2 w-2 rounded-full bg-primary shrink-0 mt-1.5" />
                            )}
                          </div>
                          <p className={`text-sm mt-1 ${!notification.read ? 'text-foreground' : 'text-muted-foreground'}`}>
                            {notification.message}
                          </p>
                          <p className="text-xs text-muted-foreground mt-2">
                            {formatRelativeTime(notification.created_at)}
                          </p>
                        </div>
                      </div>
                    ))}
                  )}
                </div>
              )}

              <CardFooter className="p-4 border-t">
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>{unreadCount} unread</span>
                  <Button variant="ghost" size="sm" onClick={() => setIsOpen(false)}>
                    Close
                  </Button>
                </div>
              </CardFooter>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function getUnreadNotificationCount(userId: string): Promise<number> {
  // This would be imported from notifications.ts
  return Promise.resolve(0);
}