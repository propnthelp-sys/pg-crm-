import { createServerSupabaseClient } from '@/lib/supabase/server';

export type NotificationType = 
  | 'new_registration'
  | 'registration_approved'
  | 'registration_rejected'
  | 'existing_tenant_update'
  | 'daily_guest_checkin'
  | 'daily_guest_checkout'
  | 'upcoming_checkout'
  | 'checkout_completed'
  | 'rent_due_reminder'
  | 'overdue_rent_reminder'
  | 'payment_received'
  | 'google_drive_error'
  | 'auto_checkout_completed'
  | 'data_cleanup_completed';

export interface NotificationPayload {
  type: NotificationType;
  workspaceId: string;
  userId?: string; // Specific user to notify, or null for all workspace members
  title: string;
  message: string;
  data?: Record<string, unknown>;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
}

export interface InAppNotification {
  id: string;
  workspace_id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  message: string;
  data: Record<string, unknown> | null;
  priority: string;
  read: boolean;
  created_at: string;
}

/**
 * Create an in-app notification for a user or workspace
 */
export async function createNotification(payload: NotificationPayload): Promise<{ success: boolean; notificationId?: string; error?: string }> {
  const supabase = createServerSupabaseClient();

  try {
    let targetUserIds: string[] = [];

    if (payload.userId) {
      // Notify specific user
      targetUserIds = [payload.userId];
    } else {
      // Notify all workspace members with relevant permissions
      const { data: members } = await supabase
        .from('pg_workspace_members')
        .select('user_id')
        .eq('workspace_id', payload.workspaceId)
        .eq('is_active', true);

      if (members) {
        targetUserIds = members.map(m => m.user_id);
      }
    }

    if (targetUserIds.length === 0) {
      return { success: true, notificationId: undefined };
    }

    // Create notifications for each user
    const notifications = targetUserIds.map(userId => ({
      workspace_id: payload.workspaceId,
      user_id: userId,
      type: payload.type,
      title: payload.title,
      message: payload.message,
      data: payload.data || {},
      priority: payload.priority || 'normal',
      read: false,
    }));

    const { data, error } = await supabase
      .from('notifications')
      .insert(notifications)
      .select('id');

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, notificationId: data?.[0]?.id };
  } catch (error) {
    console.error('Failed to create notification:', error);
    return { success: false, error: 'Failed to create notification' };
  }
}

/**
 * Get unread notification count for a user
 */
export async function getUnreadNotificationCount(userId: string): Promise<number> {
  const supabase = createServerSupabaseClient();

  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('read', false);

  if (error) return 0;
  return count || 0;
}

/**
 * Get notifications for a user
 */
export async function getUserNotifications(
  userId: string,
  options?: { limit?: number; offset?: number; unreadOnly?: boolean }
): Promise<InAppNotification[]> {
  const supabase = createServerSupabaseClient();

  let query = supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (options?.unreadOnly) {
    query = query.eq('read', false);
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  if (options?.offset) {
    query = query.range(options.offset, options.offset + (options.limit || 20) - 1);
  }

  const { data, error } = await query;

  if (error) return [];
  return data as InAppNotification[];
}

/**
 * Mark notifications as read
 */
export async function markNotificationsAsRead(notificationIds: string[], userId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = createServerSupabaseClient();

  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .in('id', notificationIds)
    .eq('user_id', userId);

  if (error) return { success: false, error: error.message };
  return { success: true };
}

/**
 * Mark all notifications as read for a user
 */
export async function markAllNotificationsAsRead(userId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = createServerSupabaseClient();

  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('user_id', userId)
    .eq('read', false);

  if (error) return { success: false, error: error.message };
  return { success: true };
}

/**
 * Delete old notifications (cleanup)
 */
export async function deleteOldNotifications(olderThanDays: number = 30): Promise<{ success: boolean; deletedCount?: number; error?: string }> {
  const supabase = createServerSupabaseClient();

  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

  const { error, count } = await supabase
    .from('notifications')
    .delete()
    .lt('created_at', cutoffDate.toISOString());

  if (error) return { success: false, error: error.message };
  return { success: true, deletedCount: count || 0 };
}

/**
 * Predefined notification templates
 */
export const notificationTemplates = {
  new_registration: (workspaceName: string, tenantName: string, type: string) => ({
    type: 'new_registration' as NotificationType,
    title: 'New Registration Request',
    message: `${tenantName} has submitted a ${type} registration for ${workspaceName}`,
    priority: 'high' as const,
  }),

  registration_approved: (workspaceName: string, tenantName: string) => ({
    type: 'registration_approved' as NotificationType,
    title: 'Registration Approved',
    message: `${tenantName}'s registration has been approved for ${workspaceName}`,
    priority: 'normal' as const,
  }),

  registration_rejected: (workspaceName: string, tenantName: string, reason?: string) => ({
    type: 'registration_rejected' as NotificationType,
    title: 'Registration Rejected',
    message: `${tenantName}'s registration for ${workspaceName} was rejected${reason ? `: ${reason}` : ''}`,
    priority: 'high' as const,
  }),

  daily_guest_checkin: (workspaceName: string, guestName: string, room: string) => ({
    type: 'daily_guest_checkin' as NotificationType,
    title: 'Daily Guest Check-in',
    message: `${guestName} checked in to ${room} at ${workspaceName}`,
    priority: 'normal' as const,
  }),

  upcoming_checkout: (workspaceName: string, guestName: string, hoursUntil: number) => ({
    type: 'upcoming_checkout' as NotificationType,
    title: 'Upcoming Checkout',
    message: `${guestName} is scheduled to checkout in ${hoursUntil} hours at ${workspaceName}`,
    priority: 'high' as const,
  }),

  checkout_completed: (workspaceName: string, guestName: string) => ({
    type: 'checkout_completed' as NotificationType,
    title: 'Checkout Completed',
    message: `${guestName} has been checked out at ${workspaceName}`,
    priority: 'normal' as const,
  }),

  rent_due_reminder: (workspaceName: string, tenantName: string, amount: number, dueDate: string) => ({
    type: 'rent_due_reminder' as NotificationType,
    title: 'Rent Due Reminder',
    message: `Rent of ₹${amount.toLocaleString()} is due for ${tenantName} on ${dueDate} at ${workspaceName}`,
    priority: 'high' as const,
  }),

  overdue_rent: (workspaceName: string, tenantName: string, amount: number, daysOverdue: number) => ({
    type: 'overdue_rent_reminder' as NotificationType,
    title: 'Rent Overdue',
    message: `${tenantName} has overdue rent of ₹${amount.toLocaleString()} (${daysOverdue} days overdue) at ${workspaceName}`,
    priority: 'urgent' as const,
  }),

  payment_received: (workspaceName: string, tenantName: string, amount: number) => ({
    type: 'payment_received' as NotificationType,
    title: 'Payment Received',
    message: `Payment of ₹${amount.toLocaleString()} received from ${tenantName} at ${workspaceName}`,
    priority: 'normal' as const,
  }),

  google_drive_error: (workspaceName: string, error: string) => ({
    type: 'google_drive_error' as NotificationType,
    title: 'Google Drive Sync Error',
    message: `Failed to sync documents to Google Drive for ${workspaceName}: ${error}`,
    priority: 'high' as const,
  }),

  auto_checkout_completed: (workspaceName: string, count: number) => ({
    type: 'auto_checkout_completed' as NotificationType,
    title: 'Auto Checkout Completed',
    message: `${count} daily guest(s) were automatically checked out at ${workspaceName}`,
    priority: 'normal' as const,
  }),

  data_cleanup_completed: (workspaceName: string, count: number) => ({
    type: 'data_cleanup_completed' as NotificationType,
    title: 'Data Cleanup Completed',
    message: `Personal data for ${count} checked-out guest(s) was cleaned up at ${workspaceName}`,
    priority: 'normal' as const,
  }),
};

/**
 * Helper to send notification using template
 */
export async function sendNotificationFromTemplate(
  templateName: keyof typeof notificationTemplates,
  workspaceId: string,
  workspaceName: string,
  params: Record<string, string | number>,
  userId?: string
): Promise<{ success: boolean; error?: string }> {
  const template = notificationTemplates[templateName];
  if (!template) {
    return { success: false, error: 'Template not found' };
  }

  // Replace placeholders in title and message
  let title = template.title;
  let message = template.message;

  Object.entries(params).forEach(([key, value]) => {
    const placeholder = `{${key}}`;
    title = title.replace(new RegExp(placeholder, 'g'), String(value));
    message = message.replace(new RegExp(placeholder, 'g'), String(value));
  })

  return createNotification({
    ...template,
    workspaceId,
    userId,
    title,
    message,
  });
}