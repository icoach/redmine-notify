import { canShowDesktopNotifications } from '@/src/shared/permissions/host-access';

export type CreateDesktopNotificationResult =
  | { ok: true; notificationId: string }
  | { ok: false; error: 'permission_denied' | 'create_failed' | 'not_visible' };

export async function createDesktopNotification(options: {
  title: string;
  message: string;
  notificationId?: string;
  requireInteraction?: boolean;
}): Promise<CreateDesktopNotificationResult> {
  if (!(await canShowDesktopNotifications())) {
    return { ok: false, error: 'permission_denied' };
  }

  const notificationId = options.notificationId ?? `redmine-notify:${Date.now()}`;

  try {
    await chrome.notifications.create(notificationId, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icon/128.png'),
      title: options.title,
      message: options.message,
      priority: 2,
      requireInteraction: options.requireInteraction ?? true,
    });
  } catch {
    return { ok: false, error: 'create_failed' };
  }

  const all = await chrome.notifications.getAll();
  if (!all[notificationId]) {
    return { ok: false, error: 'not_visible' };
  }

  return { ok: true, notificationId };
}
