import type { CachedIssue, IssueRole, NormalizedIssue } from './types';

export const FOLLOW_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

export interface FollowedIssue {
  issueId: number;
  role: IssueRole;
  previousUpdatedOn: string;
  followedAt: string;
}

export interface IssueListFilters {
  statusIds: number[];
  trackerIds: number[];
}

export function issuesLeftRole(previous: CachedIssue[], currentIds: Set<number>): CachedIssue[] {
  return previous.filter((item) => !currentIds.has(item.issue.id));
}

export function matchesIssueFilters(issue: NormalizedIssue, filters: IssueListFilters): boolean {
  if (filters.statusIds.length > 0 && !filters.statusIds.includes(issue.status.id)) return false;
  if (filters.trackerIds.length > 0 && !filters.trackerIds.includes(issue.tracker.id)) return false;
  return true;
}

/** Keep only issues that still match filters (exclude filter-driven list drops). */
export function filterFollowCandidates(
  leftIssues: CachedIssue[],
  filters: IssueListFilters,
): CachedIssue[] {
  return leftIssues.filter((item) => matchesIssueFilters(item.issue, filters));
}

/** Watched issues stay followed across status/tracker filter drops; assigned keeps filter guard. */
export function leftIssuesToFollow(
  role: IssueRole,
  leftIssues: CachedIssue[],
  filters: IssueListFilters,
): CachedIssue[] {
  if (role === 'watched') return leftIssues;
  return filterFollowCandidates(leftIssues, filters);
}

export function reconcileFollowedIssues(options: {
  existing: FollowedIssue[];
  role: IssueRole;
  leftIssues: CachedIssue[];
  currentIds: Set<number>;
  nowIso: string;
  maxAgeMs?: number;
}): FollowedIssue[] {
  const maxAgeMs = options.maxAgeMs ?? FOLLOW_MAX_AGE_MS;
  const now = new Date(options.nowIso).getTime();

  const next = options.existing.filter((followed) => {
    if (followed.role !== options.role) return true;
    if (options.currentIds.has(followed.issueId)) return false;
    return now - new Date(followed.followedAt).getTime() <= maxAgeMs;
  });

  const followedIds = new Set(
    next.filter((followed) => followed.role === options.role).map((followed) => followed.issueId),
  );

  for (const left of options.leftIssues) {
    if (followedIds.has(left.issue.id)) continue;
    next.push({
      issueId: left.issue.id,
      role: options.role,
      previousUpdatedOn: left.issue.updatedOn,
      followedAt: options.nowIso,
    });
    followedIds.add(left.issue.id);
  }

  return next;
}

export function applyFollowedUpdatedOn(
  followed: FollowedIssue[],
  latestUpdatedOn: Record<number, string>,
): FollowedIssue[] {
  return followed.map((entry) => {
    const updatedOn = latestUpdatedOn[entry.issueId];
    return updatedOn ? { ...entry, previousUpdatedOn: updatedOn } : entry;
  });
}

export function dropFollowedIssues(followed: FollowedIssue[], issueIds: Iterable<number>): FollowedIssue[] {
  const drop = new Set(issueIds);
  return followed.filter((entry) => !drop.has(entry.issueId));
}

export function stubIssueFromFollowed(followed: FollowedIssue): NormalizedIssue {
  return {
    id: followed.issueId,
    subject: '',
    description: '',
    project: { id: 0, name: '' },
    status: { id: 0, name: '' },
    priority: { id: 0, name: '' },
    tracker: { id: 0, name: '' },
    author: { id: 0, name: '' },
    createdOn: followed.followedAt,
    updatedOn: followed.previousUpdatedOn,
  };
}
