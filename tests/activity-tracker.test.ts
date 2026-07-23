import { describe, expect, it } from 'vitest';
import { detectActivitiesForIssue } from '@/src/shared/domain/activity-tracker';
import type { NormalizedIssue } from '@/src/shared/domain/types';

const issue = (updatedOn: string): NormalizedIssue => ({
  id: 1,
  subject: 'Test issue',
  description: '',
  project: { id: 1, name: 'P' },
  status: { id: 2, name: 'In Progress' },
  priority: { id: 3, name: 'Normal' },
  tracker: { id: 4, name: 'Bug' },
  author: { id: 5, name: 'Author' },
  createdOn: '2026-01-01T00:00:00Z',
  updatedOn,
});

describe('activity-tracker', () => {
  it('bootstraps journal watermark without creating activities', () => {
    const result = detectActivitiesForIssue({
      instanceId: 'inst',
      role: 'assigned',
      issue: issue('2026-06-29T10:00:00Z'),
      journals: [
        {
          id: 10,
          user: { id: 1, name: 'Jan' },
          createdOn: '2026-06-29T09:00:00Z',
          notes: 'Old comment',
          details: [],
        },
      ],
      lastJournalId: 0,
      bootstrap: true,
    });

    expect(result.activities).toHaveLength(0);
    expect(result.nextJournalId).toBe(10);
  });

  it('creates comment activity for new journal notes', () => {
    const result = detectActivitiesForIssue({
      instanceId: 'inst',
      role: 'assigned',
      issue: issue('2026-06-29T11:00:00Z'),
      previousUpdatedOn: '2026-06-29T10:00:00Z',
      journals: [
        {
          id: 11,
          user: { id: 2, name: 'Eva' },
          createdOn: '2026-06-29T11:00:00Z',
          notes: 'Please review this',
          details: [],
        },
      ],
      lastJournalId: 10,
      bootstrap: false,
    });

    expect(result.activities).toHaveLength(1);
    expect(result.activities[0].kind).toBe('comment');
    expect(result.activities[0].message).toBe('Please review this');
  });

  it('creates update activity when issue changes without comment', () => {
    const result = detectActivitiesForIssue({
      instanceId: 'inst',
      role: 'assigned',
      issue: issue('2026-06-29T11:00:00Z'),
      previousUpdatedOn: '2026-06-29T10:00:00Z',
      journals: [
        {
          id: 12,
          user: { id: 2, name: 'Eva' },
          createdOn: '2026-06-29T11:00:00Z',
          notes: '',
          details: [{ property: 'attr', name: 'status_id', oldValue: '1', newValue: '2' }],
        },
      ],
      lastJournalId: 11,
      bootstrap: false,
    });

    expect(result.activities).toHaveLength(1);
    expect(result.activities[0].kind).toBe('update');
    expect(result.activities[0].userName).toBe('Eva');
  });

  it('detects new comments on re-entry when journal watermark exists', () => {
    const result = detectActivitiesForIssue({
      instanceId: 'inst',
      role: 'watched',
      issue: issue('2026-07-22T17:21:00Z'),
      journals: [
        {
          id: 12,
          user: { id: 1, name: 'Michal' },
          createdOn: '2026-07-22T17:21:00Z',
          notes: 'Tak máme další kolo.',
          details: [],
        },
      ],
      lastJournalId: 11,
      bootstrap: true,
    });

    expect(result.activities).toHaveLength(1);
    expect(result.activities[0].kind).toBe('comment');
    expect(result.activities[0].message).toBe('Tak máme další kolo.');
    expect(result.nextJournalId).toBe(12);
  });

  it('detects update on re-entry without role cache when watermark exists', () => {
    const result = detectActivitiesForIssue({
      instanceId: 'inst',
      role: 'assigned',
      issue: issue('2026-07-22T17:21:00Z'),
      journals: [
        {
          id: 12,
          user: { id: 1, name: 'Michal' },
          createdOn: '2026-07-22T17:21:00Z',
          notes: '',
          details: [{ property: 'attr', name: 'assigned_to_id', oldValue: '1', newValue: '2' }],
        },
      ],
      lastJournalId: 11,
      bootstrap: true,
    });

    expect(result.activities).toHaveLength(1);
    expect(result.activities[0].kind).toBe('update');
    expect(result.activities[0].userName).toBe('Michal');
  });
});
