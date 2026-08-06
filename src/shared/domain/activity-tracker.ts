import { activityKey, stripHtml } from '@/src/lib/utils';
import type { ActivityEntry, IssueRole, JournalEntry, NormalizedIssue } from './types';

const MAX_ACTIVITY_PER_INSTANCE = 300;
const COMMENT_PREVIEW_LENGTH = 140;

export function truncateText(text: string, maxLength = COMMENT_PREVIEW_LENGTH): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, maxLength - 1)}…`;
}

export function mergeActivityEntries(existing: ActivityEntry[], incoming: ActivityEntry[]): ActivityEntry[] {
  const map = new Map(existing.map((entry) => [entry.key, entry]));
  for (const entry of incoming) {
    map.set(entry.key, entry);
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdOn).getTime() - new Date(a.createdOn).getTime(),
  );
}

export function trimActivityForInstance(activity: ActivityEntry[], instanceId: string): ActivityEntry[] {
  const forInstance = activity.filter((entry) => entry.instanceId === instanceId);
  const rest = activity.filter((entry) => entry.instanceId !== instanceId);
  return [...rest, ...forInstance.slice(0, MAX_ACTIVITY_PER_INSTANCE)];
}

export function countUnreadActivities(
  activity: ActivityEntry[],
  readKeys: Set<string> | string[],
  instanceId?: string,
): number {
  const readSet = readKeys instanceof Set ? readKeys : new Set(readKeys);
  return activity.filter(
    (entry) => !readSet.has(entry.key) && (!instanceId || entry.instanceId === instanceId),
  ).length;
}

export function countTotalBadgeUnread(
  activity: ActivityEntry[],
  readKeys: string[],
  instances: Array<{ id: string; enabled: boolean }>,
): number {
  const enabledIds = new Set(instances.filter((i) => i.enabled).map((i) => i.id));
  return countUnreadActivities(
    activity.filter((entry) => enabledIds.has(entry.instanceId)),
    readKeys,
  );
}

function buildCommentActivity(
  instanceId: string,
  role: IssueRole,
  issue: NormalizedIssue,
  journal: JournalEntry,
): ActivityEntry {
  return {
    key: activityKey(instanceId, 'comment', issue.id, journal.id),
    instanceId,
    issueId: issue.id,
    role,
    kind: 'comment',
    journalId: journal.id,
    userName: journal.user.name,
    message: truncateText(stripHtml(journal.notes)),
    issueSubject: issue.subject,
    trackerName: issue.tracker.name,
    statusName: issue.status.name,
    statusId: issue.status.id,
    createdOn: journal.createdOn,
  };
}

function buildUpdateActivity(
  instanceId: string,
  role: IssueRole,
  issue: NormalizedIssue,
  userName: string,
): ActivityEntry {
  return {
    key: activityKey(instanceId, 'update', issue.id, undefined, issue.updatedOn),
    instanceId,
    issueId: issue.id,
    role,
    kind: 'update',
    userName,
    message: '',
    issueSubject: issue.subject,
    trackerName: issue.tracker.name,
    statusName: issue.status.name,
    statusId: issue.status.id,
    createdOn: issue.updatedOn,
  };
}

function isOwnChange(actorId: number, skipOwn: boolean, currentUserId?: number): boolean {
  return skipOwn && currentUserId !== undefined && actorId === currentUserId;
}

export function detectActivitiesForIssue(options: {
  instanceId: string;
  role: IssueRole;
  issue: NormalizedIssue;
  previousUpdatedOn?: string;
  journals: JournalEntry[];
  lastJournalId: number;
  bootstrap: boolean;
  skipOwn?: boolean;
  currentUserId?: number;
}): { activities: ActivityEntry[]; nextJournalId: number } {
  const {
    instanceId,
    role,
    issue,
    previousUpdatedOn,
    journals,
    lastJournalId,
    bootstrap,
    skipOwn = false,
    currentUserId,
  } = options;
  const maxJournalId = journals.reduce((max, journal) => Math.max(max, journal.id), lastJournalId);

  // First-ever encounter: watermark only, no history flood.
  if (bootstrap && lastJournalId === 0) {
    return { activities: [], nextJournalId: maxJournalId };
  }

  const newJournals = journals.filter((journal) => journal.id > lastJournalId);
  const activities: ActivityEntry[] = [];
  let hadComment = false;

  for (const journal of newJournals) {
    if (!journal.notes.trim()) continue;
    hadComment = true;
    if (isOwnChange(journal.user.id, skipOwn, currentUserId)) continue;
    activities.push(buildCommentActivity(instanceId, role, issue, journal));
  }

  const issueChanged = previousUpdatedOn === undefined || previousUpdatedOn !== issue.updatedOn;
  if (issueChanged && !hadComment) {
    const updateJournal = newJournals.reduce<JournalEntry | undefined>(
      (latest, journal) => (!latest || journal.id > latest.id ? journal : latest),
      undefined,
    );
    const actorId = updateJournal?.user.id ?? issue.author.id;
    if (!isOwnChange(actorId, skipOwn, currentUserId)) {
      const userName = updateJournal?.user.name ?? issue.author.name;
      activities.push(buildUpdateActivity(instanceId, role, issue, userName));
    }
  }

  return { activities, nextJournalId: maxJournalId };
}

export function sortActivities(activity: ActivityEntry[]): ActivityEntry[] {
  return [...activity].sort(
    (a, b) => new Date(b.createdOn).getTime() - new Date(a.createdOn).getTime(),
  );
}

export function filterActivitiesForWorkspace(
  activity: ActivityEntry[],
  instanceId: string,
): ActivityEntry[] {
  return sortActivities(activity.filter((entry) => entry.instanceId === instanceId));
}

export type ActivityThread = {
  key: string;
  issueId: number;
  instanceId: string;
  latest: ActivityEntry;
  older: ActivityEntry[];
};

function activityToThread(entry: ActivityEntry): ActivityThread {
  return {
    key: entry.key,
    issueId: entry.issueId,
    instanceId: entry.instanceId,
    latest: entry,
    older: [],
  };
}

/** Group a chronologically ordered activity list into issue threads (first-seen order). */
export function groupActivitiesByIssue(activities: ActivityEntry[]): ActivityThread[] {
  const groups = new Map<string, ActivityEntry[]>();
  const order: string[] = [];

  for (const entry of activities) {
    const key = `${entry.instanceId}:${entry.issueId}`;
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, [entry]);
      order.push(key);
      continue;
    }
    existing.push(entry);
  }

  return order.map((key) => {
    const entries = groups.get(key)!;
    const sorted = [...entries].sort(
      (a, b) => new Date(b.createdOn).getTime() - new Date(a.createdOn).getTime(),
    );
    const [latest, ...older] = sorted;
    // Single-item groups render as ungrouped rows (no collapse chrome).
    if (older.length === 0) return activityToThread(latest);
    return {
      key,
      issueId: latest.issueId,
      instanceId: latest.instanceId,
      latest,
      older,
    };
  });
}

/** Group activities into threads, or one thread per entry when grouping is disabled. */
export function groupActivities(
  activities: ActivityEntry[],
  groupByIssue: boolean,
): ActivityThread[] {
  if (groupByIssue) return groupActivitiesByIssue(activities);
  return activities.map(activityToThread);
}
