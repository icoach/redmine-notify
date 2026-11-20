import { formatAbsoluteTimestamp, stripHtml } from '@/src/lib/utils';
import type { IssueDetail } from './types';

export function formatIssuePlainText(
  detail: IssueDetail,
  issueUrl: string,
  options?: { formatDate?: (iso: string) => string },
): string {
  const formatDate =
    options?.formatDate ?? ((iso: string) => formatAbsoluteTimestamp(new Date(iso)));

  const description = stripHtml(detail.description);
  const comments = detail.journals
    .filter((journal) => journal.notes.trim())
    .slice()
    .sort((a, b) => new Date(a.createdOn).getTime() - new Date(b.createdOn).getTime());

  const meta = [
    `Project: ${detail.project.name}`,
    `Tracker: ${detail.tracker.name}`,
    `Status: ${detail.status.name}`,
    `Priority: ${detail.priority.name}`,
  ].join(' | ');

  const people = [
    `Author: ${detail.author.name}`,
    detail.assignedTo ? `Assignee: ${detail.assignedTo.name}` : undefined,
  ]
    .filter(Boolean)
    .join(' | ');

  const lines = [`#${detail.id} ${detail.subject}`, meta, people, issueUrl];

  if (description) {
    lines.push('', 'Description', '-----------', description);
  }

  if (comments.length > 0) {
    lines.push('', 'Comments', '--------');
    for (const comment of comments) {
      lines.push(
        `${comment.user.name} — ${formatDate(comment.createdOn)}`,
        stripHtml(comment.notes),
        '',
      );
    }
  }

  return `${lines.join('\n').trim()}\n`;
}
