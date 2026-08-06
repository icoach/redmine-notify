import { describe, expect, it } from 'vitest';
import { pruneReadKeys } from '@/src/shared/domain/read-keys';
import type { ActivityEntry, CachedIssue, RedmineInstance } from '@/src/shared/domain/types';

const instance: RedmineInstance = {
  id: 'inst',
  name: 'Test',
  url: 'https://example.com',
  apiKey: 'key',
  enabled: true,
  pollIntervalMin: 5,
  roles: [{ role: 'assigned', enabled: true }],
  filters: { statusIds: [], trackerIds: [], limit: 50 },
  notifications: { enabled: true, assigned: true, watched: false, groupByIssue: true, collapseGrouped: true, skipOwn: true },
  statusTones: {},
};

describe('read-keys', () => {
  it('keeps read keys tied to current activity and cache', () => {
    const activity: ActivityEntry[] = [{
      key: 'inst:comment:1:10',
      instanceId: 'inst',
      issueId: 1,
      role: 'assigned',
      kind: 'comment',
      journalId: 10,
      userName: 'Jan',
      message: 'Hi',
      issueSubject: 'Issue',
      trackerName: 'Bug',
      statusName: 'New',
      statusId: 1,
      createdOn: '2026-01-01T00:00:00Z',
    }];
    const cache: Record<string, CachedIssue[]> = {
      'inst:assigned': [{
        instanceId: 'inst',
        role: 'assigned',
        fetchedAt: 'now',
        issue: {
          id: 2,
          subject: 'Other',
          description: '',
          project: { id: 1, name: 'P' },
          status: { id: 1, name: 'New' },
          priority: { id: 1, name: 'Normal' },
          tracker: { id: 1, name: 'Bug' },
          author: { id: 1, name: 'A' },
          createdOn: '2026-01-01T00:00:00Z',
          updatedOn: '2026-01-02T00:00:00Z',
        },
      }],
    };

    const pruned = pruneReadKeys(
      ['inst:comment:1:10', 'inst:2:2026-01-02T00:00:00Z', 'inst:stale:key'],
      activity,
      cache,
      [instance],
    );

    expect(pruned).toEqual(['inst:comment:1:10', 'inst:2:2026-01-02T00:00:00Z']);
  });
});
