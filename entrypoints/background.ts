import {
  bootstrapBackground,
  fetchIssueText,
  markActivityRead,
  markAllRead,
  markRead,
  openIssue,
  pollAllInstances,
  pollInstance,
  refreshBadge,
  scheduleAlarms,
} from '@/src/background/services';
import { parseWorkspaceUrl } from '@/src/lib/url-validation';
import { RedmineApiClient } from '@/src/shared/api/redmine-client';
import { sanitizeGlobalSettings, sanitizeInstances } from '@/src/shared/domain/settings-validation';
import { onMessage } from '@/src/shared/messaging/protocol';
import { createDesktopNotification } from '@/src/shared/notifications/desktop';
import { getMissingHostPatterns } from '@/src/shared/permissions/host-access';
import { storage } from '@/src/shared/storage/repository';
import type { RedmineInstance } from '@/src/shared/domain/types';

async function ensureHostAccess(urls: string[]): Promise<{ ok: true } | { ok: false; error: 'PERMISSION_DENIED' }> {
  const missing = await getMissingHostPatterns(urls);
  if (missing.length > 0) return { ok: false, error: 'PERMISSION_DENIED' };
  return { ok: true };
}

function normalizeInstances(instances: RedmineInstance[]): RedmineInstance[] | { error: 'INVALID_URL' } {
  const normalized: RedmineInstance[] = [];

  for (const instance of instances) {
    const parsed = parseWorkspaceUrl(instance.url);
    if (!parsed.ok) return { error: 'INVALID_URL' };
    normalized.push({ ...instance, url: parsed.url });
  }

  return normalized;
}

export default defineBackground(() => {
  onMessage('GET_STATE', async () => storage.getAppState());

  onMessage('GET_GLOBAL_SETTINGS', async () => storage.getGlobalSettings());

  onMessage('REFRESH_INSTANCE', async ({ data }) => {
    const instance = await storage.getInstance(data.instanceId);
    if (!instance) return { ok: false, error: 'Instance not found' };
    const result = await pollInstance(instance);
    await refreshBadge();
    return result;
  });

  onMessage('REFRESH_ALL', async () => {
    await pollAllInstances();
    return { ok: true };
  });

  onMessage('MARK_READ', async ({ data }) => {
    await markRead(data.instanceId, data.issueId, data.updatedOn);
    return { ok: true };
  });

  onMessage('MARK_ACTIVITY_READ', async ({ data }) => {
    await markActivityRead(data.key);
    return { ok: true };
  });

  onMessage('MARK_ALL_READ', async () => {
    await markAllRead();
    return { ok: true };
  });

  onMessage('INSTANCES_UPDATED', async () => {
    await scheduleAlarms();
    await pollAllInstances();
    return { ok: true };
  });

  onMessage('TEST_CONNECTION', async ({ data }) => {
    const parsed = parseWorkspaceUrl(data.url);
    if (!parsed.ok) return { ok: false, error: 'INVALID_URL' };
    try {
      const access = await ensureHostAccess([parsed.url]);
      if (!access.ok) return access;
      const client = new RedmineApiClient({ url: parsed.url, apiKey: data.apiKey });
      const result = await client.validateConnection();
      return { ok: true, userName: result.userName, userId: result.userId };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'Connection failed' };
    }
  });

  onMessage('FETCH_METADATA', async ({ data }) => {
    const parsed = parseWorkspaceUrl(data.url);
    if (!parsed.ok) return { ok: false, error: 'INVALID_URL' };
    try {
      const access = await ensureHostAccess([parsed.url]);
      if (!access.ok) return access;
      const client = new RedmineApiClient({ url: parsed.url, apiKey: data.apiKey });
      const metadata = await client.fetchMetadata();
      return { ok: true, ...metadata };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'Failed to fetch metadata' };
    }
  });

  onMessage('SAVE_INSTANCES', async ({ data }) => {
    const normalized = normalizeInstances(data.instances);
    if ('error' in normalized) return { ok: false, error: normalized.error };

    const sanitized = sanitizeInstances(normalized);
    const access = await ensureHostAccess(sanitized.map((i) => i.url));
    if (!access.ok) return access;

    const previous = await storage.getInstances();
    const nextIds = new Set(sanitized.map((i) => i.id));
    for (const instance of previous) {
      if (!nextIds.has(instance.id)) {
        await storage.removeInstanceData(instance.id);
      }
    }

    await storage.saveInstances(sanitized);
    return { ok: true };
  });

  onMessage('SAVE_GLOBAL_SETTINGS', async ({ data }) => {
    await storage.saveGlobalSettings(sanitizeGlobalSettings(data.settings));
    return { ok: true };
  });

  onMessage('SAVE_UI', async ({ data }) => {
    await storage.saveUi(data);
    return { ok: true };
  });

  onMessage('OPEN_OPTIONS', async () => {
    await chrome.runtime.openOptionsPage();
    return { ok: true };
  });

  onMessage('OPEN_ISSUE', async ({ data }) => {
    await openIssue(data.instanceId, data.issueId);
    return { ok: true };
  });

  onMessage('FETCH_ISSUE_TEXT', async ({ data }) => fetchIssueText(data.instanceId, data.issueId));

  onMessage('TEST_DESKTOP_NOTIFICATION', async ({ data }) => {
    const result = await createDesktopNotification({
      title: data.title,
      message: data.message,
      notificationId: `redmine-notify:test:${Date.now()}`,
      requireInteraction: true,
    });
    if (!result.ok) return { ok: false, error: result.error };
    return { ok: true, notificationId: result.notificationId };
  });

  void bootstrapBackground();
});
