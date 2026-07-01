import { unreadKey } from '@/src/lib/utils';
import { cacheKey } from '../storage/keys';
import type { CachedIssue, IssueRole, NormalizedIssue, RedmineInstance, UnreadEntry } from './types';

export function computeUnreadEntries(
  instanceId: string,
  role: IssueRole,
  issues: NormalizedIssue[],
  readKeys: Set<string>,
): UnreadEntry[] {
  return issues
    .filter((issue) => !readKeys.has(unreadKey(instanceId, issue.id, issue.updatedOn)))
    .map((issue) => ({
      key: unreadKey(instanceId, issue.id, issue.updatedOn),
      instanceId,
      issueId: issue.id,
      updatedOn: issue.updatedOn,
      role,
    }));
}

export function mergeUnreadEntries(existing: UnreadEntry[], incoming: UnreadEntry[]): UnreadEntry[] {
  const map = new Map(existing.map((e) => [e.key, e]));
  for (const entry of incoming) {
    map.set(entry.key, entry);
  }
  return Array.from(map.values());
}

export function removeUnreadForIssue(
  unread: UnreadEntry[],
  instanceId: string,
  issueId: number,
): UnreadEntry[] {
  return unread.filter((e) => !(e.instanceId === instanceId && e.issueId === issueId));
}

export function removeUnreadForRole(
  unread: UnreadEntry[],
  instanceId: string,
  role: IssueRole,
): UnreadEntry[] {
  return unread.filter((e) => !(e.instanceId === instanceId && e.role === role));
}

export function countUnread(unread: UnreadEntry[], instanceId?: string): number {
  if (!instanceId) return unread.length;
  return unread.filter((e) => e.instanceId === instanceId).length;
}

export function countTotalUnread(
  cache: Record<string, CachedIssue[]>,
  readKeys: string[],
  instances: RedmineInstance[],
): number {
  const readSet = new Set(readKeys);
  const seen = new Set<string>();
  let total = 0;

  for (const instance of instances) {
    if (!instance.enabled) continue;
    for (const { role, enabled } of instance.roles) {
      if (!enabled) continue;
      for (const item of cache[cacheKey(instance.id, role)] ?? []) {
        const dedupeKey = `${instance.id}:${item.issue.id}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);
        if (!readSet.has(unreadKey(instance.id, item.issue.id, item.issue.updatedOn))) {
          total += 1;
        }
      }
    }
  }

  return total;
}

export function countUnreadByRole(
  unread: UnreadEntry[],
  instanceId: string,
  role: IssueRole,
): number {
  return unread.filter((e) => e.instanceId === instanceId && e.role === role).length;
}

export function dedupeIssuesAcrossRoles(cached: CachedIssue[]): CachedIssue[] {
  const seen = new Set<number>();
  const result: CachedIssue[] = [];

  for (const item of cached) {
    if (seen.has(item.issue.id)) continue;
    seen.add(item.issue.id);
    result.push(item);
  }

  return result;
}

export function orderIssuesByIds(issues: NormalizedIssue[], orderIds: number[]): NormalizedIssue[] {
  const byId = new Map(issues.map((issue) => [issue.id, issue]));
  const ordered = orderIds
    .map((id) => byId.get(id))
    .filter((issue): issue is NormalizedIssue => issue !== undefined);
  const known = new Set(orderIds);
  return [...ordered, ...issues.filter((issue) => !known.has(issue.id))];
}

export function sortIssues(
  issues: NormalizedIssue[],
  readKeys: Set<string>,
  instanceId: string,
  sortOrder: 'unread-first' | 'priority' | 'updated' | 'created',
): NormalizedIssue[] {
  const priorityRank: Record<string, number> = {
    immediate: 0,
    urgent: 1,
    high: 2,
    normal: 3,
    low: 4,
  };

  const getPriorityRank = (name: string) =>
    priorityRank[name.toLowerCase()] ?? priorityRank.normal;

  return [...issues].sort((a, b) => {
    if (sortOrder === 'unread-first') {
      const aUnread = readKeys.has(unreadKey(instanceId, a.id, a.updatedOn)) ? 1 : 0;
      const bUnread = readKeys.has(unreadKey(instanceId, b.id, b.updatedOn)) ? 1 : 0;
      if (aUnread !== bUnread) return aUnread - bUnread;
      const pr = getPriorityRank(a.priority.name) - getPriorityRank(b.priority.name);
      if (pr !== 0) return pr;
      return new Date(b.updatedOn).getTime() - new Date(a.updatedOn).getTime();
    }

    if (sortOrder === 'priority') {
      const pr = getPriorityRank(a.priority.name) - getPriorityRank(b.priority.name);
      if (pr !== 0) return pr;
      return new Date(b.updatedOn).getTime() - new Date(a.updatedOn).getTime();
    }

    if (sortOrder === 'created') {
      return new Date(b.createdOn).getTime() - new Date(a.createdOn).getTime();
    }

    return new Date(b.updatedOn).getTime() - new Date(a.updatedOn).getTime();
  });
}
