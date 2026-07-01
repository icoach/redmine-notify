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

export function statusClass(name: string): string {
  const key = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const match = (patterns: string[]) => patterns.some((p) => key.includes(p));

  if (match(['closed', 'uzavren', 'archiv'])) return 'bg-[#9ca3af] text-white';
  if (match(['reject', 'zamit', 'odmit'])) return 'bg-[#fc5c65] text-white';
  if (match(['new', 'novy', 'nov'])) return 'bg-[#1985ff] text-white';
  if (match(['progress', 'probih', 'pracuj', 'develop', 'implement'])) return 'bg-[#f59e0b] text-white';
  if (match(['resolved', 'vyresen', 'complete', 'done', 'hotov'])) return 'bg-[#00a884] text-white';
  if (match(['feedback', 'zpetna', 'review', 'kontrol'])) return 'bg-[#a855f7] text-white';
  if (match(['wait', 'cek', 'pending', 'client', 'klient'])) return 'bg-[#fb923c] text-white';
  if (match(['test', 'qa', 'overov'])) return 'bg-[#6366f1] text-white';
  if (match(['pause', 'pozast', 'hold', 'blok'])) return 'bg-[#787c81] text-white';

  return 'bg-[#759fcf] text-white';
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
