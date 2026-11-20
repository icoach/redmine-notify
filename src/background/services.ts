import { buildIssueUrl, stripHtml, unreadKey } from '@/src/lib/utils';
import { formatIssuePlainText } from '@/src/shared/domain/issue-text';
import { parseWorkspaceUrl } from '@/src/lib/url-validation';
import { RedmineApiClient, RedmineApiError } from '@/src/shared/api/redmine-client';
import {
  countTotalBadgeUnread,
  detectActivitiesForIssue,
  mergeActivityEntries,
  trimActivityForInstance,
} from '@/src/shared/domain/activity-tracker';
import { autoAssignStatusTones, hasMissingStatusToneIds } from '@/src/shared/domain/status-tones';
import {
  applyFollowedUpdatedOn,
  dropFollowedIssues,
  leftIssuesToFollow,
  issuesLeftRole,
  matchesIssueFilters,
  reconcileFollowedIssues,
  stubIssueFromFollowed,
  type FollowedIssue,
} from '@/src/shared/domain/followed-issues';
import { pruneReadKeys } from '@/src/shared/domain/read-keys';
import { computeUnreadEntries, countUnread, mergeUnreadEntries, removeUnreadForIssue } from '@/src/shared/domain/unread-tracker';
import {
  filterNotificationActivities,
  getRolesToPoll,
  isNotificationSource,
  preferNotificationSourceRole,
} from '@/src/shared/domain/workspace-roles';
import type {
  ActivityEntry,
  CachedIssue,
  IssueRole,
  NormalizedIssue,
  RedmineInstance,
} from '@/src/shared/domain/types';
import { createDesktopNotification } from '@/src/shared/notifications/desktop';
import {
  canShowDesktopNotifications,
  getMissingHostPatterns,
} from '@/src/shared/permissions/host-access';
import { storage } from '@/src/shared/storage/repository';
import { isPopupOpen, resetPopupSession } from '@/src/shared/storage/popup-session';

type DetailQueueItem = {
  issue: NormalizedIssue;
  role: IssueRole;
  previousUpdatedOn?: string;
  forceDetail?: boolean;
};

function isInaccessibleIssueError(error: unknown): boolean {
  return error instanceof RedmineApiError && (error.status === 403 || error.status === 404);
}

function enqueueDetail(
  queue: Map<number, DetailQueueItem>,
  instance: RedmineInstance,
  item: DetailQueueItem,
): void {
  const existing = queue.get(item.issue.id);
  if (!existing) {
    queue.set(item.issue.id, item);
    return;
  }

  const role = preferNotificationSourceRole(instance, existing.role, item.role);
  queue.set(item.issue.id, {
    ...existing,
    role,
    forceDetail: Boolean(existing.forceDetail || item.forceDetail),
    previousUpdatedOn: existing.previousUpdatedOn ?? item.previousUpdatedOn,
    issue: role === item.role ? item.issue : existing.issue,
  });
}

const pollInFlight = new Map<string, Promise<{ ok: boolean; error?: string }>>();

async function ensureInstanceStatusTones(
  instance: RedmineInstance,
  statusIds: Iterable<number>,
): Promise<RedmineInstance> {
  if (!hasMissingStatusToneIds(statusIds, instance.statusTones ?? {})) {
    return instance;
  }

  const current = await storage.getInstance(instance.id);
  if (!current) return instance;

  const toneMap = current.statusTones ?? {};
  if (!hasMissingStatusToneIds(statusIds, toneMap)) {
    return current;
  }

  const parsed = parseWorkspaceUrl(current.url);
  if (!parsed.ok) return current;

  const missingHosts = await getMissingHostPatterns([parsed.url]);
  if (missingHosts.length > 0) return current;

  try {
    const client = new RedmineApiClient({ url: parsed.url, apiKey: current.apiKey });
    const metadata = await client.fetchMetadata();
    const statusTones = autoAssignStatusTones(metadata.statuses, toneMap, { preserveOverrides: true });
    const updated = await storage.patchInstanceStatusTones(instance.id, statusTones);
    return updated ?? { ...current, statusTones };
  } catch {
    return current;
  }
}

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
  if (!(await canShowDesktopNotifications())) return;

  const lastNotifiedJournal = await storage.getLastNotifiedJournal();
  const instanceJournalNotified = lastNotifiedJournal[instance.id] ?? {};
  const lastNotified = await storage.getLastNotified();
  const instanceNotified = lastNotified[instance.id] ?? {};
  let shown = 0;
  const popupOpen = await isPopupOpen();

  for (const entry of activities) {
    if (shown >= maxCount) break;

    if (entry.kind === 'comment') {
      const journalId = entry.journalId;
      if (!journalId) continue;
      if (instanceJournalNotified[entry.issueId] === journalId) continue;
      if (popupOpen) continue;

      const notificationId = `${instance.id}:${entry.issueId}:journal:${journalId}`;
      const comment = stripHtml(entry.message);
      const result = await createDesktopNotification({
        title: `[${instance.name}] #${entry.issueId} — ${entry.issueSubject}`,
        message: comment ? `${entry.userName}: ${comment}` : entry.userName,
        notificationId,
      });
      if (!result.ok) continue;

      instanceJournalNotified[entry.issueId] = journalId;
      instanceNotified[entry.issueId] = entry.createdOn;
      shown += 1;
      continue;
    }

    if (instanceNotified[entry.issueId] === entry.createdOn) continue;
    if (popupOpen) continue;

    const notificationId = `${instance.id}:${entry.issueId}:${entry.createdOn}`;
    const result = await createDesktopNotification({
      title: `[${instance.name}] #${entry.issueId}`,
      message: entry.issueSubject,
      notificationId,
    });
    if (!result.ok) continue;

    instanceNotified[entry.issueId] = entry.createdOn;
    shown += 1;
  }

  lastNotifiedJournal[instance.id] = instanceJournalNotified;
  lastNotified[instance.id] = instanceNotified;
  await storage.saveLastNotifiedJournal(lastNotifiedJournal);
  await storage.saveLastNotified(lastNotified);
}

async function ensureCurrentUserId(
  instance: RedmineInstance,
  client: RedmineApiClient,
): Promise<RedmineInstance> {
  if (!instance.notifications.skipOwn || instance.currentUserId !== undefined) {
    return instance;
  }

  try {
    const result = await client.validateConnection();
    if (result.userId === undefined) return instance;
    const updated = await storage.patchInstanceCurrentUserId(instance.id, result.userId);
    return updated ?? { ...instance, currentUserId: result.userId };
  } catch {
    return instance;
  }
}

export async function collectIssueActivities(
  client: RedmineApiClient,
  instance: RedmineInstance,
  queue: Map<number, DetailQueueItem>,
  watermarks: Record<string, Record<number, number>>,
): Promise<{
  activities: ActivityEntry[];
  latestUpdatedOn: Record<number, string>;
  inaccessibleIssueIds: number[];
  filterMismatchedIssueIds: number[];
}> {
  const activities: ActivityEntry[] = [];
  const latestUpdatedOn: Record<number, string> = {};
  const inaccessibleIssueIds: number[] = [];
  const filterMismatchedIssueIds: number[] = [];

  if (!watermarks[instance.id]) watermarks[instance.id] = {};

  for (const item of queue.values()) {
    const lastJournalId = watermarks[instance.id][item.issue.id] ?? 0;
    const bootstrap = item.previousUpdatedOn === undefined;
    const needsDetail =
      item.forceDetail || bootstrap || item.previousUpdatedOn !== item.issue.updatedOn;

    if (!needsDetail) continue;

    try {
      const detail = await client.fetchIssueDetail(item.issue.id);
      const { activities: detected, nextJournalId } = detectActivitiesForIssue({
        instanceId: instance.id,
        role: item.role,
        issue: detail,
        previousUpdatedOn: item.previousUpdatedOn,
        journals: detail.journals,
        lastJournalId,
        bootstrap,
        skipOwn: instance.notifications.skipOwn,
        currentUserId: instance.currentUserId,
      });

      watermarks[instance.id][item.issue.id] = nextJournalId;
      latestUpdatedOn[item.issue.id] = detail.updatedOn;
      activities.push(...detected);

      if (
        item.forceDetail &&
        item.role !== 'watched' &&
        !matchesIssueFilters(detail, instance.filters)
      ) {
        filterMismatchedIssueIds.push(item.issue.id);
      }
    } catch (error) {
      if (isInaccessibleIssueError(error)) {
        inaccessibleIssueIds.push(item.issue.id);
        continue;
      }
      // Transient network/timeout errors: skip this issue for the cycle.
      continue;
    }
  }

  return { activities, latestUpdatedOn, inaccessibleIssueIds, filterMismatchedIssueIds };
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
  let workingInstance = await ensureCurrentUserId(instance, client);
  const readKeys = new Set(await storage.getReadKeys());
  let unread = await storage.getUnread();
  const detailQueue = new Map<number, DetailQueueItem>();
  const followedByInstance = await storage.getFollowedIssues();
  let followed: FollowedIssue[] = followedByInstance[instance.id] ?? [];
  const seenStatusIds = new Set<number>();

  try {
    const rolesToPoll = getRolesToPoll(workingInstance);
    for (const role of rolesToPoll) {
      const previousCached = await storage.getCachedIssues(workingInstance.id, role);
      const previousById = new Map(previousCached.map((item) => [item.issue.id, item.issue]));
      const issues = await client.fetchIssues(role, workingInstance.filters);
      const fetchedAt = new Date().toISOString();
      const currentIds = new Set(issues.map((issue) => issue.id));

      if (isNotificationSource(instance, role)) {
        followed = reconcileFollowedIssues({
          existing: followed,
          role,
          leftIssues: leftIssuesToFollow(
            role,
            issuesLeftRole(previousCached, currentIds),
            instance.filters,
          ),
          currentIds,
          nowIso: fetchedAt,
        });
      } else {
        followed = followed.filter((entry) => entry.role !== role);
      }

      for (const issue of issues) {
        seenStatusIds.add(issue.status.id);
        const previousUpdatedOn = previousById.get(issue.id)?.updatedOn;
        if (previousUpdatedOn === undefined || previousUpdatedOn !== issue.updatedOn) {
          enqueueDetail(detailQueue, workingInstance, { issue, role, previousUpdatedOn });
        }
      }

      for (const entry of followed.filter((item) => item.role === role)) {
        enqueueDetail(detailQueue, workingInstance, {
          issue: stubIssueFromFollowed(entry),
          role,
          previousUpdatedOn: entry.previousUpdatedOn,
          forceDetail: true,
        });
      }

      const cached: CachedIssue[] = issues.map((issue) => ({
        instanceId: workingInstance.id,
        role,
        issue,
        fetchedAt,
      }));
      await storage.setCachedIssues(workingInstance.id, role, cached);

      const roleUnread = computeUnreadEntries(workingInstance.id, role, issues, readKeys);
      unread = mergeUnreadEntries(
        unread.filter((entry) => !(entry.instanceId === workingInstance.id && entry.role === role)),
        roleUnread,
      );
    }

    for (const item of detailQueue.values()) {
      const statusId = item.issue.status.id;
      if (statusId > 0) seenStatusIds.add(statusId);
    }
    workingInstance = await ensureInstanceStatusTones(workingInstance, seenStatusIds);

    const pollRoleSet = new Set(rolesToPoll);
    followed = followed.filter(
      (entry) => pollRoleSet.has(entry.role) && isNotificationSource(workingInstance, entry.role),
    );

    const watermarks = await storage.getJournalWatermarks();
    const {
      activities: detectedActivities,
      latestUpdatedOn,
      inaccessibleIssueIds,
      filterMismatchedIssueIds,
    } = await collectIssueActivities(client, workingInstance, detailQueue, watermarks);
    await storage.saveJournalWatermarks(watermarks);

    const newActivities = filterNotificationActivities(workingInstance, detectedActivities);

    followed = applyFollowedUpdatedOn(followed, latestUpdatedOn);
    followed = dropFollowedIssues(followed, [...inaccessibleIssueIds, ...filterMismatchedIssueIds]);
    followedByInstance[workingInstance.id] = followed;
    await storage.saveFollowedIssues(followedByInstance);

    let activity = mergeActivityEntries(await storage.getActivity(), newActivities);
    activity = trimActivityForInstance(activity, workingInstance.id);
    // Keep stored activity aligned with current notification sources.
    activity = [
      ...activity.filter((entry) => entry.instanceId !== workingInstance.id),
      ...filterNotificationActivities(
        workingInstance,
        activity.filter((entry) => entry.instanceId === workingInstance.id),
      ),
    ];
    await storage.saveActivity(activity);

    await storage.saveUnread(unread);
    await pruneStoredReadKeys();
    const settings = await storage.getGlobalSettings();
    await showActivityNotifications(workingInstance, newActivities, settings.maxNotificationsPerCycle);
    await storage.savePollState({
      instanceId: workingInstance.id,
      lastPollAt: new Date().toISOString(),
      unreadCount: countUnread(unread, workingInstance.id),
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
  const activity = await storage.getActivity();
  const readKeys = await storage.getReadKeys();
  const readSet = new Set(readKeys);

  for (const entry of activity) {
    readSet.add(entry.key);
  }

  await storage.saveReadKeys(Array.from(readSet));
  await refreshBadge();
}

export async function openIssue(instanceId: string, issueId: number): Promise<void> {
  const instance = await storage.getInstance(instanceId);
  if (!instance) return;
  await chrome.tabs.create({ url: buildIssueUrl(instance.url, issueId) });
}

export async function fetchIssueText(
  instanceId: string,
  issueId: number,
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const instance = await storage.getInstance(instanceId);
  if (!instance) return { ok: false, error: 'Instance not found' };

  try {
    const client = new RedmineApiClient({ url: instance.url, apiKey: instance.apiKey });
    const detail = await client.fetchIssueDetail(issueId);
    return {
      ok: true,
      text: formatIssuePlainText(detail, buildIssueUrl(instance.url, issueId)),
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to fetch issue',
    };
  }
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
