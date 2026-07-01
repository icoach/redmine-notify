import { buildIssueUrl, unreadKey } from '@/src/lib/utils';
import { parseWorkspaceUrl } from '@/src/lib/url-validation';
import { RedmineApiClient } from '@/src/shared/api/redmine-client';
import {
  countTotalBadgeUnread,
  detectActivitiesForIssue,
  mergeActivityEntries,
  trimActivityForInstance,
} from '@/src/shared/domain/activity-tracker';
import { pruneReadKeys } from '@/src/shared/domain/read-keys';
import { computeUnreadEntries, countUnread, mergeUnreadEntries, removeUnreadForIssue } from '@/src/shared/domain/unread-tracker';
import type {
  ActivityEntry,
  CachedIssue,
  IssueRole,
  NormalizedIssue,
  RedmineInstance,
} from '@/src/shared/domain/types';
import { getMissingHostPatterns } from '@/src/shared/permissions/host-access';
import { storage } from '@/src/shared/storage/repository';
import { isPopupOpen, resetPopupSession } from '@/src/shared/storage/popup-session';

type DetailQueueItem = {
  issue: NormalizedIssue;
  role: IssueRole;
  previousUpdatedOn?: string;
};

const pollInFlight = new Map<string, Promise<{ ok: boolean; error?: string }>>();

export async function refreshBadge(): Promise<void> {
  const { activity, readKeys, instances, pollStates } = await storage.getAppState();
  const enabledInstances = instances.filter((i) => i.enabled);
  const hasError = enabledInstances.some((instance) => Boolean(pollStates[instance.id]?.lastError));

  if (hasError) {
    await chrome.action.setBadgeBackgroundColor({ color: '#dc2626' });
    await chrome.action.setBadgeTextColor({ color: '#FFFFFF' });
    await chrome.action.setBadgeText({ text: '!' });
    return;
  }

  const total = countTotalBadgeUnread(activity, readKeys, instances);
  await chrome.action.setBadgeBackgroundColor({ color: '#1985ff' });
  await chrome.action.setBadgeTextColor({ color: '#FFFFFF' });
  if (total > 0) {
    await chrome.action.setBadgeText({ text: total > 99 ? '99+' : String(total) });
  } else {
    await chrome.action.setBadgeText({ text: '' });
  }
}

async function pruneStoredReadKeys(): Promise<void> {
  const [readKeys, activity, cache, instances] = await Promise.all([
    storage.getReadKeys(),
    storage.getActivity(),
    storage.getCache(),
    storage.getInstances(),
  ]);
  const pruned = pruneReadKeys(readKeys, activity, cache, instances);
  if (pruned.length !== readKeys.length) {
    await storage.saveReadKeys(pruned);
  }
}

export async function showActivityNotifications(
  instance: RedmineInstance,
  activities: ActivityEntry[],
  maxCount: number,
): Promise<void> {
  if (!instance.notifications.enabled) return;

  const lastNotifiedJournal = await storage.getLastNotifiedJournal();
  const instanceJournalNotified = lastNotifiedJournal[instance.id] ?? {};
  const lastNotified = await storage.getLastNotified();
  const instanceNotified = lastNotified[instance.id] ?? {};
  let shown = 0;
  const popupOpen = await isPopupOpen();

  for (const entry of activities) {
    if (shown >= maxCount) break;
    if (
      instance.notifications.statusIds.length > 0 &&
      !instance.notifications.statusIds.includes(entry.statusId)
    ) {
      continue;
    }

    if (entry.kind === 'comment') {
      const journalId = entry.journalId;
      if (!journalId) continue;
      if (instanceJournalNotified[entry.issueId] === journalId) continue;
      if (popupOpen) continue;

      instanceJournalNotified[entry.issueId] = journalId;
      instanceNotified[entry.issueId] = entry.createdOn;
      shown += 1;

      const notificationId = `${instance.id}:${entry.issueId}:journal:${journalId}`;
      await chrome.notifications.create(notificationId, {
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icon/128.png'),
        title: `[${instance.name}] #${entry.issueId} — ${entry.userName}`,
        message: entry.message || entry.issueSubject,
        priority: 1,
      });
      continue;
    }

    if (instanceNotified[entry.issueId] === entry.createdOn) continue;
    if (popupOpen) continue;

    instanceNotified[entry.issueId] = entry.createdOn;
    shown += 1;

    const notificationId = `${instance.id}:${entry.issueId}:${entry.createdOn}`;
    await chrome.notifications.create(notificationId, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icon/128.png'),
      title: `[${instance.name}] #${entry.issueId}`,
      message: entry.issueSubject,
      priority: 1,
    });
  }

  lastNotifiedJournal[instance.id] = instanceJournalNotified;
  lastNotified[instance.id] = instanceNotified;
  await storage.saveLastNotifiedJournal(lastNotifiedJournal);
  await storage.saveLastNotified(lastNotified);
}

export async function collectIssueActivities(
  client: RedmineApiClient,
  instance: RedmineInstance,
  queue: Map<number, DetailQueueItem>,
  watermarks: Record<string, Record<number, number>>,
): Promise<ActivityEntry[]> {
  const activities: ActivityEntry[] = [];

  if (!watermarks[instance.id]) watermarks[instance.id] = {};

  for (const item of queue.values()) {
    const lastJournalId = watermarks[instance.id][item.issue.id] ?? 0;
    const bootstrap = item.previousUpdatedOn === undefined;
    const needsDetail = bootstrap || item.previousUpdatedOn !== item.issue.updatedOn;

    if (!needsDetail) continue;

    const detail = await client.fetchIssueDetail(item.issue.id);
    const { activities: detected, nextJournalId } = detectActivitiesForIssue({
      instanceId: instance.id,
      role: item.role,
      issue: detail,
      previousUpdatedOn: item.previousUpdatedOn,
      journals: detail.journals,
      lastJournalId,
      bootstrap,
    });

    watermarks[instance.id][item.issue.id] = nextJournalId;
    activities.push(...detected);
  }

  return activities;
}

async function pollInstanceInternal(instance: RedmineInstance): Promise<{ ok: boolean; error?: string }> {
  if (!instance.enabled || !instance.url || !instance.apiKey) {
    return { ok: false, error: 'Instance disabled or incomplete' };
  }

  const parsed = parseWorkspaceUrl(instance.url);
  if (!parsed.ok) {
    return { ok: false, error: 'Invalid workspace URL' };
  }

  const missing = await getMissingHostPatterns([parsed.url]);
  if (missing.length > 0) {
    return { ok: false, error: 'Host permission required — re-save workspace in settings' };
  }

  const client = new RedmineApiClient({ url: parsed.url, apiKey: instance.apiKey });
  const readKeys = new Set(await storage.getReadKeys());
  let unread = await storage.getUnread();
  const detailQueue = new Map<number, DetailQueueItem>();

  try {
    for (const roleConfig of instance.roles) {
      if (!roleConfig.enabled) continue;
      const role = roleConfig.role;
      const previousCached = await storage.getCachedIssues(instance.id, role);
      const previousById = new Map(previousCached.map((item) => [item.issue.id, item.issue]));
      const issues = await client.fetchIssues(role, instance.filters);
      const fetchedAt = new Date().toISOString();

      for (const issue of issues) {
        const previousUpdatedOn = previousById.get(issue.id)?.updatedOn;
        if (previousUpdatedOn === undefined || previousUpdatedOn !== issue.updatedOn) {
          if (!detailQueue.has(issue.id)) {
            detailQueue.set(issue.id, { issue, role, previousUpdatedOn });
          }
        }
      }

      const cached: CachedIssue[] = issues.map((issue) => ({
        instanceId: instance.id,
        role,
        issue,
        fetchedAt,
      }));
      await storage.setCachedIssues(instance.id, role, cached);

      const roleUnread = computeUnreadEntries(instance.id, role, issues, readKeys);
      unread = mergeUnreadEntries(
        unread.filter((entry) => !(entry.instanceId === instance.id && entry.role === role)),
        roleUnread,
      );
    }

    const watermarks = await storage.getJournalWatermarks();
    const newActivities = await collectIssueActivities(
      client,
      instance,
      detailQueue,
      watermarks,
    );
    await storage.saveJournalWatermarks(watermarks);

    let activity = mergeActivityEntries(await storage.getActivity(), newActivities);
    activity = trimActivityForInstance(activity, instance.id);
    await storage.saveActivity(activity);

    await storage.saveUnread(unread);
    await pruneStoredReadKeys();
    const settings = await storage.getGlobalSettings();
    await showActivityNotifications(instance, newActivities, settings.maxNotificationsPerCycle);
    await storage.savePollState({
      instanceId: instance.id,
      lastPollAt: new Date().toISOString(),
      unreadCount: countUnread(unread, instance.id),
    });
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Poll failed';
    await storage.savePollState({
      instanceId: instance.id,
      lastPollAt: new Date().toISOString(),
      lastError: message,
      unreadCount: countUnread(unread, instance.id),
    });
    return { ok: false, error: message };
  }
}

export async function pollInstance(instance: RedmineInstance): Promise<{ ok: boolean; error?: string }> {
  const existing = pollInFlight.get(instance.id);
  if (existing) return existing;

  const pollPromise = pollInstanceInternal(instance).finally(() => {
    pollInFlight.delete(instance.id);
  });
  pollInFlight.set(instance.id, pollPromise);
  return pollPromise;
}

export async function pollAllInstances(): Promise<void> {
  const instances = await storage.getInstances();
  for (const instance of instances.filter((i) => i.enabled)) {
    await pollInstance(instance);
  }
  await refreshBadge();
}

export async function scheduleAlarms(): Promise<void> {
  const alarms = await chrome.alarms.getAll();
  for (const alarm of alarms) {
    if (alarm.name.startsWith('poll:')) await chrome.alarms.clear(alarm.name);
  }

  const instances = await storage.getInstances();
  let offset = 0;
  for (const instance of instances.filter((i) => i.enabled)) {
    await chrome.alarms.create(`poll:${instance.id}`, {
      delayInMinutes: Math.max(0.1, offset / 60),
      periodInMinutes: Math.max(1, instance.pollIntervalMin),
    });
    offset += 30;
  }
}

export async function markRead(instanceId: string, issueId: number, updatedOn: string): Promise<void> {
  const key = unreadKey(instanceId, issueId, updatedOn);
  const readKeys = await storage.getReadKeys();
  if (!readKeys.includes(key)) {
    readKeys.push(key);
    await storage.saveReadKeys(readKeys);
  }
  let unread = await storage.getUnread();
  unread = removeUnreadForIssue(unread, instanceId, issueId);
  await storage.saveUnread(unread);
  await refreshBadge();
}

export async function markActivityRead(key: string): Promise<void> {
  const readKeys = await storage.getReadKeys();
  if (!readKeys.includes(key)) {
    readKeys.push(key);
    await storage.saveReadKeys(readKeys);
  }
  await refreshBadge();
}

export async function markAllRead(): Promise<void> {
  const instances = await storage.getInstances();
  const activity = await storage.getActivity();
  const readKeys = await storage.getReadKeys();
  const readSet = new Set(readKeys);
  const markedKeys = new Set<string>();

  for (const entry of activity) {
    readSet.add(entry.key);
    markedKeys.add(entry.key);
  }

  for (const instance of instances) {
    for (const roleConfig of instance.roles) {
      if (!roleConfig.enabled) continue;
      const cached = await storage.getCachedIssues(instance.id, roleConfig.role);
      for (const item of cached) {
        const key = unreadKey(instance.id, item.issue.id, item.issue.updatedOn);
        readSet.add(key);
        markedKeys.add(key);
      }
    }
  }

  await storage.saveReadKeys(Array.from(readSet));
  const unread = (await storage.getUnread()).filter((entry) => !markedKeys.has(entry.key));
  await storage.saveUnread(unread);
  await refreshBadge();
}

export async function openIssue(instanceId: string, issueId: number): Promise<void> {
  const instance = await storage.getInstance(instanceId);
  if (!instance) return;
  await chrome.tabs.create({ url: buildIssueUrl(instance.url, issueId) });
}

export function setupNotificationClickHandler(): void {
  chrome.notifications.onClicked.addListener(async (notificationId) => {
    const [instanceId, issueIdStr] = notificationId.split(':');
    const issueId = Number(issueIdStr);
    if (instanceId && issueId) {
      await openIssue(instanceId, issueId);
      await chrome.notifications.clear(notificationId);
    }
  });
}

export function setupAlarmHandler(): void {
  chrome.alarms.onAlarm.addListener(async (alarm) => {
    if (!alarm.name.startsWith('poll:')) return;
    const instanceId = alarm.name.replace('poll:', '');
    const instance = await storage.getInstance(instanceId);
    if (instance) {
      await pollInstance(instance);
      await refreshBadge();
    }
  });
}

export async function bootstrapBackground(): Promise<void> {
  const instances = await storage.getInstances();
  if (instances.length === 0) {
    chrome.runtime.onInstalled.addListener((details) => {
      if (details.reason === 'install') {
        chrome.runtime.openOptionsPage();
      }
    });
  }

  setupAlarmHandler();
  setupNotificationClickHandler();
  await resetPopupSession();
  await scheduleAlarms();
  await refreshBadge();
  await pollAllInstances();
}

// Backward-compatible alias used by markRead/markActivityRead callers during transition
export const updateBadge = refreshBadge;
