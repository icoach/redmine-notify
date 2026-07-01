import { describe, expect, it } from 'vitest';
import { normalizeIssue, normalizeIssueDetail } from '@/src/shared/domain/issue-normalizer';

describe('issue-normalizer', () => {
  it('normalizes issue fields', () => {
    const issue = normalizeIssue({
      id: 10,
      subject: 'Hello',
      description: 'Body',
      project: { id: 1, name: 'Proj' },
      status: { id: 1, name: 'New' },
      priority: { id: 2, name: 'High' },
      tracker: { id: 3, name: 'Bug' },
      author: { id: 4, name: 'Author' },
      assigned_to: { id: 5, name: 'Dev' },
      created_on: '2026-01-01T00:00:00Z',
      updated_on: '2026-01-02T00:00:00Z',
    });

    expect(issue.assignedTo?.name).toBe('Dev');
    expect(issue.updatedOn).toBe('2026-01-02T00:00:00Z');
  });

  it('normalizes journals in detail', () => {
    const detail = normalizeIssueDetail({
      id: 10,
      subject: 'Hello',
      project: { id: 1, name: 'Proj' },
      status: { id: 1, name: 'New' },
      priority: { id: 2, name: 'High' },
      tracker: { id: 3, name: 'Bug' },
      author: { id: 4, name: 'Author' },
      created_on: '2026-01-01T00:00:00Z',
      updated_on: '2026-01-02T00:00:00Z',
      journals: [
        {
          id: 1,
          user: { id: 4, name: 'Author' },
          created_on: '2026-01-02T01:00:00Z',
          notes: 'Update',
          details: [{ property: 'attr', name: 'status_id', old_value: '1', new_value: '2' }],
        },
      ],
    });

    expect(detail.journals).toHaveLength(1);
    expect(detail.journals[0].notes).toBe('Update');
    expect(detail.journals[0].details[0].newValue).toBe('2');
  });
});
