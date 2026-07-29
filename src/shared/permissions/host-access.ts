import { parseWorkspaceUrl } from '@/src/lib/url-validation';

export async function collectOriginPatterns(urls: string[]): Promise<string[]> {
  const patterns = new Set<string>();
  for (const url of urls) {
    const parsed = parseWorkspaceUrl(url);
    if (parsed.ok) patterns.add(parsed.originPattern);
  }
  return [...patterns];
}

export async function getMissingHostPatterns(urls: string[]): Promise<string[]> {
  const patterns = await collectOriginPatterns(urls);
  const missing: string[] = [];

  for (const pattern of patterns) {
    const has = await chrome.permissions.contains({ origins: [pattern] });
    if (!has) missing.push(pattern);
  }

  return missing;
}

export async function requestHostPermissions(
  urls: string[],
): Promise<{ ok: true } | { ok: false; deniedPattern?: string }> {
  const missing = await getMissingHostPatterns(urls);
  if (missing.length === 0) return { ok: true };

  const granted = await chrome.permissions.request({ origins: missing });
  if (!granted) return { ok: false, deniedPattern: missing[0] };

  return { ok: true };
}

export type DesktopNotificationDenialReason = 'missing_permission' | 'level_denied';

export type DesktopNotificationLevel = 'granted' | 'denied' | 'unavailable';

export type DesktopNotificationAccess =
  | { ok: true }
  | { ok: false; reason: DesktopNotificationDenialReason };

export type DesktopNotificationStatus = {
  optionalPermission: boolean;
  level: DesktopNotificationLevel;
  canShow: boolean;
  reason?: DesktopNotificationDenialReason;
};

/** Optional `notifications` permission only (not Chrome notification level). */
export async function hasNotificationPermission(): Promise<boolean> {
  return chrome.permissions.contains({ permissions: ['notifications'] });
}

/**
 * Detailed desktop-notification capability for UI diagnostics.
 * Optional permission granted AND chrome.notifications level is `granted`.
 */
export async function getDesktopNotificationStatus(): Promise<DesktopNotificationStatus> {
  const optionalPermission = await hasNotificationPermission();
  if (!optionalPermission) {
    return {
      optionalPermission: false,
      level: 'unavailable',
      canShow: false,
      reason: 'missing_permission',
    };
  }

  const getLevel = chrome.notifications?.getPermissionLevel;
  if (!getLevel) {
    return {
      optionalPermission: true,
      level: 'unavailable',
      canShow: false,
      reason: 'missing_permission',
    };
  }

  const level = await getLevel();
  if (level !== 'granted') {
    return {
      optionalPermission: true,
      level: 'denied',
      canShow: false,
      reason: 'level_denied',
    };
  }

  return { optionalPermission: true, level: 'granted', canShow: true };
}

export async function getDesktopNotificationAccess(): Promise<DesktopNotificationAccess> {
  const status = await getDesktopNotificationStatus();
  if (status.canShow) return { ok: true };
  return { ok: false, reason: status.reason ?? 'missing_permission' };
}

export async function canShowDesktopNotifications(): Promise<boolean> {
  return (await getDesktopNotificationStatus()).canShow;
}

export async function requestNotificationPermission(): Promise<boolean> {
  const current = await getDesktopNotificationAccess();
  if (current.ok) return true;

  if (current.reason === 'missing_permission') {
    const granted = await chrome.permissions.request({ permissions: ['notifications'] });
    if (!granted) return false;
  }

  // Re-check optional permission + notification level after the prompt.
  return canShowDesktopNotifications();
}

export async function removeNotificationPermission(): Promise<void> {
  if (await hasNotificationPermission()) {
    await chrome.permissions.remove({ permissions: ['notifications'] });
  }
}
