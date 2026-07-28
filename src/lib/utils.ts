import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateId(): string {
  return crypto.randomUUID();
}

export function normalizeUrl(url: string): string {
  return url.replace(/\/+$/, '');
}

export function buildIssueUrl(instanceUrl: string, issueId: number): string {
  return `${normalizeUrl(instanceUrl)}/issues/${issueId}`;
}

export function unreadKey(instanceId: string, issueId: number, updatedOn: string): string {
  return `${instanceId}:${issueId}:${updatedOn}`;
}

export function activityKey(
  instanceId: string,
  kind: 'comment' | 'update',
  issueId: number,
  journalId?: number,
  updatedOn?: string,
): string {
  if (kind === 'comment' && journalId !== undefined) {
    return `${instanceId}:comment:${issueId}:${journalId}`;
  }
  return `${instanceId}:update:${issueId}:${updatedOn ?? 'unknown'}`;
}

export function stripHtml(html: string): string {
  if (!html) return '';

  const withBreaks = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>\s*/gi, '\n')
    .replace(/<\/div>\s*/gi, '\n')
    .replace(/<\/li>\s*/gi, '\n');

  let text: string;
  if (typeof DOMParser !== 'undefined') {
    text = new DOMParser().parseFromString(withBreaks, 'text/html').body.textContent ?? '';
  } else {
    text = withBreaks
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
  }

  return text
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function priorityClass(name: string): string {
  const key = name.toLowerCase();
  const map: Record<string, string> = {
    immediate: 'bg-[#eb3b5a] text-white',
    urgent: 'bg-[#F27D3E] text-white',
    high: 'bg-[#DAA21C] text-white',
    normal: 'bg-[#759FCF] text-white',
    low: 'bg-[#eef1f4] text-[#555]',
  };
  return map[key] ?? map.normal;
}

/** Compact relative time: `14h ago`, `2d ago`. */
export function formatShortRelativeTime(date: Date, now = new Date()): string {
  const seconds = Math.max(0, Math.round((now.getTime() - date.getTime()) / 1000));
  if (seconds < 60) return `${Math.max(1, seconds)}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 60) return `${days}d ago`;
  const months = Math.round(days / 30);
  if (months < 24) return `${months}mo ago`;
  return `${Math.round(months / 12)}y ago`;
}

export function formatAbsoluteTimestamp(date: Date): string {
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
