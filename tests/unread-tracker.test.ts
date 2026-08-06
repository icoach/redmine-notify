import { describe, expect, it } from 'vitest';
import {
  computeUnreadEntries,
  countTotalUnread,
  countUnread,
  countUnreadByRole,
  mergeUnreadEntries,
  orderIssuesByIds,
  removeUnreadForIssue,
  sortIssues,
} from '@/src/shared/domain/unread-tracker';
import type { CachedIssue, NormalizedIssue, RedmineInstance, UnreadEntry } from '@/src/shared/domain/types';

const issue = (id: number, updatedOn: string, priority = 'Normal'): NormalizedIssue => ({
  id,
  subject: `Issue ${id}`,
  description: '',
  project: { id: 1, name: 'P' },
  status: { id: 1, name: 'New' },
  priority: { id: 2, name: priority },
  tracker: { id: 3, name: 'Bug' },
  author: { id: 4, name: 'A' },
  createdOn: '2026-01-01T00:00:00Z',
  updatedOn,
});

describe('unread-tracker', () => {
  it('computes unread entries excluding read keys', () => {
    const entries = computeUnreadEntries('inst', 'assigned', [issue(1, 't1'), issue(2, 't2')], new Set(['inst:1:t1']));
    expect(entries).toHaveLength(1);
    expect(entries[0].issueId).toBe(2);
  });

  it('merges unread entries by key', () => {
    const a: UnreadEntry[] = [{ key: 'k1', instanceId: 'i', issueId: 1, updatedOn: 't', role: 'assigned' }];
    const b: UnreadEntry[] = [{ key: 'k2', instanceId: 'i', issueId: 2, updatedOn: 't', role: 'assigned' }];
    expect(mergeUnreadEntries(a, b)).toHaveLength(2);
  });

  it('removes unread for issue', () => {
    const unread: UnreadEntry[] = [
      { key: 'k1', instanceId: 'i', issueId: 1, updatedOn: 't', role: 'assigned' },
      { key: 'k2', instanceId: 'i', issueId: 2, updatedOn: 't', role: 'assigned' },
    ];
    expect(removeUnreadForIssue(unread, 'i', 1)).toHaveLength(1);
  });

  it('counts unread globally and per role', () => {
    const unread: UnreadEntry[] = [
      { key: 'k1', instanceId: 'i', issueId: 1, updatedOn: 't', role: 'assigned' },
      { key: 'k2', instanceId: 'i', issueId: 2, updatedOn: 't', role: 'reported' },
    ];
    expect(countUnread(unread)).toBe(2);
    expect(countUnreadByRole(unread, 'i', 'assigned')).toBe(1);
  });

  it('sorts unread first then priority', () => {
    const issues = [issue(1, 't1', 'Low'), issue(2, 't2', 'High'), issue(3, 't3', 'Normal')];
    const readSet = new Set(['inst:1:t1']);
    const sorted = sortIssues(issues, readSet, 'inst', 'unread-first');
    expect(sorted[0].id).toBe(2);
    expect(sorted[1].id).toBe(3);
    expect(sorted[2].id).toBe(1);
  });

  it('counts total unread from cache and read keys without role duplicates', () => {
    const instances: RedmineInstance[] = [{
      id: 'inst',
      name: 'Test',
      url: 'https://example.com',
      apiKey: 'key',
      enabled: true,
      pollIntervalMin: 5,
      roles: [
        { role: 'assigned', enabled: true },
        { role: 'reported', enabled: true },
      ],
      filters: { statusIds: [], trackerIds: [], limit: 50 },
      notifications: { enabled: true, assigned: true, watched: false, groupByIssue: true, collapseGrouped: true, skipOwn: true },
      statusTones: {},
    }];
    const cache: Record<string, CachedIssue[]> = {
      'inst:assigned': [{ instanceId: 'inst', role: 'assigned', issue: issue(1, 't1'), fetchedAt: 'now' }],
      'inst:reported': [{ instanceId: 'inst', role: 'reported', issue: issue(1, 't1'), fetchedAt: 'now' }],
    };

    expect(countTotalUnread(cache, [], instances)).toBe(1);
    expect(countTotalUnread(cache, ['inst:1:t1'], instances)).toBe(0);
  });

  it('preserves list order when applying stable order ids', () => {
    const issues = [issue(1, 't1'), issue(2, 't2'), issue(3, 't3')];
    const ordered = orderIssuesByIds(issues, [2, 1]);
    expect(ordered.map((i) => i.id)).toEqual([2, 1, 3]);
  });
});
