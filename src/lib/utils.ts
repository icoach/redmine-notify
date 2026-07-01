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

  if (match(['closed', 'uzavren', 'archiv'])) return 'bg-[#eef1f4] text-[#787c81]';
  if (match(['reject', 'zamit', 'odmit'])) return 'bg-[#fde8ea] text-[#e03544]';
  if (match(['new', 'novy', 'nov'])) return 'bg-[#e8f3ff] text-[#1985ff]';
  if (match(['progress', 'probih', 'pracuj', 'develop', 'implement'])) return 'bg-[#fef3c7] text-[#d97706]';
  if (match(['resolved', 'vyresen', 'complete', 'done', 'hotov'])) return 'bg-[#d1fae5] text-[#059669]';
  if (match(['feedback', 'zpetna', 'review', 'kontrol'])) return 'bg-[#f3e8ff] text-[#9333ea]';
  if (match(['wait', 'cek', 'pending', 'client', 'klient'])) return 'bg-[#ffedd5] text-[#ea580c]';
  if (match(['test', 'qa', 'overov'])) return 'bg-[#e0e7ff] text-[#4f46e5]';
  if (match(['pause', 'pozast', 'hold', 'blok'])) return 'bg-[#eef1f4] text-[#555]';

  return 'bg-[#e8eef4] text-[#5a8fc4]';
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
