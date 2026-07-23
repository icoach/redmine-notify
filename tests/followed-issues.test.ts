import { describe, expect, it } from 'vitest';
import {
  FOLLOW_MAX_AGE_MS,
  applyFollowedUpdatedOn,
  dropFollowedIssues,
  filterFollowCandidates,
  leftIssuesToFollow,
  issuesLeftRole,
  matchesIssueFilters,
  reconcileFollowedIssues,
} from '@/src/shared/domain/followed-issues';
import type { CachedIssue, NormalizedIssue } from '@/src/shared/domain/types';

const issue = (
  id: number,
  updatedOn: string,
  overrides: Partial<Pick<NormalizedIssue, 'status' | 'tracker'>> = {},
): NormalizedIssue => ({
  id,
  subject: `Issue ${id}`,
  description: '',
  project: { id: 1, name: 'P' },
  status: overrides.status ?? { id: 1, name: 'New' },
  priority: { id: 1, name: 'Normal' },
  tracker: overrides.tracker ?? { id: 1, name: 'Task' },
  author: { id: 1, name: 'Author' },
  createdOn: '2026-01-01T00:00:00Z',
  updatedOn,
});

const cached = (
  id: number,
  updatedOn: string,
  overrides: Partial<Pick<NormalizedIssue, 'status' | 'tracker'>> = {},
): CachedIssue => ({
  instanceId: 'ws',
  role: 'assigned',
  fetchedAt: updatedOn,
  issue: issue(id, updatedOn, overrides),
});

describe('followed-issues', () => {
  it('detects issues that left the assigned role list', () => {
    const previous = [cached(10, '2026-07-22T08:00:00Z'), cached(11, '2026-07-22T08:00:00Z')];
    const left = issuesLeftRole(previous, new Set([11]));
    expect(left.map((item) => item.issue.id)).toEqual([10]);
  });

  it('starts following issues after reassignment away from me', () => {
    const nowIso = '2026-07-22T09:00:00Z';
    const followed = reconcileFollowedIssues({
      existing: [],
      role: 'assigned',
      leftIssues: [cached(10, '2026-07-22T08:30:00Z')],
      currentIds: new Set(),
      nowIso,
    });

    expect(followed).toEqual([
      {
        issueId: 10,
        role: 'assigned',
        previousUpdatedOn: '2026-07-22T08:30:00Z',
        followedAt: nowIso,
      },
    ]);
  });

  it('stops following when issue returns to the role list', () => {
    const followed = reconcileFollowedIssues({
      existing: [
        {
          issueId: 10,
          role: 'assigned',
          previousUpdatedOn: '2026-07-22T08:30:00Z',
          followedAt: '2026-07-22T09:00:00Z',
        },
      ],
      role: 'assigned',
      leftIssues: [],
      currentIds: new Set([10]),
      nowIso: '2026-07-22T10:00:00Z',
    });

    expect(followed).toEqual([]);
  });

  it('keeps recent followed issues and drops expired ones', () => {
    const followed = reconcileFollowedIssues({
      existing: [
        {
          issueId: 10,
          role: 'assigned',
          previousUpdatedOn: '2026-07-22T08:30:00Z',
          followedAt: '2026-07-22T09:00:00Z',
        },
        {
          issueId: 11,
          role: 'assigned',
          previousUpdatedOn: '2026-07-01T00:00:00Z',
          followedAt: '2026-07-01T00:00:00Z',
        },
      ],
      role: 'assigned',
      leftIssues: [],
      currentIds: new Set(),
      nowIso: '2026-07-22T10:00:00Z',
      maxAgeMs: FOLLOW_MAX_AGE_MS,
    });

    expect(followed.map((item) => item.issueId)).toEqual([10]);
  });

  it('updates previousUpdatedOn after detail poll', () => {
    const updated = applyFollowedUpdatedOn(
      [
        {
          issueId: 10,
          role: 'assigned',
          previousUpdatedOn: '2026-07-22T08:30:00Z',
          followedAt: '2026-07-22T09:00:00Z',
        },
      ],
      { 10: '2026-07-22T10:15:00Z' },
    );

    expect(updated[0].previousUpdatedOn).toBe('2026-07-22T10:15:00Z');
  });

  it('does not follow issues that left because of status/tracker filters', () => {
    const left = [
      cached(10, '2026-07-22T08:00:00Z', { status: { id: 2, name: 'Closed' } }),
      cached(11, '2026-07-22T08:00:00Z', { status: { id: 1, name: 'New' } }),
    ];
    const candidates = filterFollowCandidates(left, { statusIds: [1], trackerIds: [] });
    expect(candidates.map((item) => item.issue.id)).toEqual([11]);
    expect(matchesIssueFilters(left[0].issue, { statusIds: [1], trackerIds: [] })).toBe(false);
  });

  it('follows watched issues even when they drop due to status filters', () => {
    const left = [
      { ...cached(10, '2026-07-22T08:00:00Z', { status: { id: 2, name: 'Closed' } }), role: 'watched' as const },
    ];
    const candidates = leftIssuesToFollow('watched', left, { statusIds: [1], trackerIds: [] });
    expect(candidates.map((item) => item.issue.id)).toEqual([10]);
  });

  it('still filters assigned follow candidates by status', () => {
    const left = [cached(10, '2026-07-22T08:00:00Z', { status: { id: 2, name: 'Closed' } })];
    const candidates = leftIssuesToFollow('assigned', left, { statusIds: [1], trackerIds: [] });
    expect(candidates).toEqual([]);
  });

  it('drops inaccessible or filter-mismatched followed issues', () => {
    const followed = dropFollowedIssues(
      [
        {
          issueId: 10,
          role: 'assigned',
          previousUpdatedOn: '2026-07-22T08:30:00Z',
          followedAt: '2026-07-22T09:00:00Z',
        },
        {
          issueId: 11,
          role: 'assigned',
          previousUpdatedOn: '2026-07-22T08:30:00Z',
          followedAt: '2026-07-22T09:00:00Z',
        },
      ],
      [10],
    );
    expect(followed.map((item) => item.issueId)).toEqual([11]);
  });
});
