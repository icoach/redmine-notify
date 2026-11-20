import { describe, expect, it } from 'vitest';
import { formatIssuePlainText } from '@/src/shared/domain/issue-text';
import type { IssueDetail } from '@/src/shared/domain/types';

function issue(partial?: Partial<IssueDetail>): IssueDetail {
  return {
    id: 123,
    subject: 'Fix sitemap',
    description: '<p>Stop serving <strong>old</strong> sitemaps.</p>',
    project: { id: 1, name: 'Web' },
    status: { id: 2, name: 'In progress' },
    priority: { id: 2, name: 'Normal' },
    tracker: { id: 1, name: 'Bug' },
    author: { id: 4, name: 'Ada' },
    assignedTo: { id: 5, name: 'Bob' },
    createdOn: '2026-01-01T00:00:00Z',
    updatedOn: '2026-01-02T00:00:00Z',
    journals: [
      {
        id: 1,
        user: { id: 5, name: 'Bob' },
        createdOn: '2026-01-02T09:41:00Z',
        notes: '<p>Ready on staging.</p>',
        details: [],
      },
      {
        id: 2,
        user: { id: 4, name: 'Ada' },
        createdOn: '2026-01-02T10:00:00Z',
        notes: '',
        details: [{ property: 'attr', name: 'status_id', oldValue: '1', newValue: '2' }],
      },
      {
        id: 3,
        user: { id: 4, name: 'Ada' },
        createdOn: '2026-01-01T08:00:00Z',
        notes: 'Please take a look.',
        details: [],
      },
    ],
    ...partial,
  };
}

describe('formatIssuePlainText', () => {
  const formatDate = () => '20 Nov 2026, 09:41';

  it('formats header, stripped description, and comments in chronological order', () => {
    const text = formatIssuePlainText(issue(), 'https://redmine.example.com/issues/123', {
      formatDate,
    });

    expect(text).toBe(
      [
        '#123 Fix sitemap',
        'Project: Web | Tracker: Bug | Status: In progress | Priority: Normal',
        'Author: Ada | Assignee: Bob',
        'https://redmine.example.com/issues/123',
        '',
        'Description',
        '-----------',
        'Stop serving old sitemaps.',
        '',
        'Comments',
        '--------',
        'Ada — 20 Nov 2026, 09:41',
        'Please take a look.',
        '',
        'Bob — 20 Nov 2026, 09:41',
        'Ready on staging.',
        '',
      ].join('\n'),
    );
  });

  it('skips empty description, missing assignee, and journals without notes', () => {
    const text = formatIssuePlainText(
      issue({
        description: '   ',
        assignedTo: undefined,
        journals: [
          {
            id: 9,
            user: { id: 1, name: 'Ada' },
            createdOn: '2026-01-02T00:00:00Z',
            notes: '   ',
            details: [],
          },
        ],
      }),
      'https://redmine.example.com/issues/123',
      { formatDate },
    );

    expect(text).toBe(
      [
        '#123 Fix sitemap',
        'Project: Web | Tracker: Bug | Status: In progress | Priority: Normal',
        'Author: Ada',
        'https://redmine.example.com/issues/123',
        '',
      ].join('\n'),
    );
    expect(text).not.toContain('Description');
    expect(text).not.toContain('Comments');
    expect(text).not.toContain('Assignee');
  });
});
