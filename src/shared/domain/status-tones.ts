import type { RedmineStatus, StatusTone } from './types';

export const STATUS_TONES: StatusTone[] = [
  'new',
  'progress',
  'feedback',
  'waiting',
  'test',
  'resolved',
  'rejected',
  'paused',
  'closed',
  'default',
];

const OPEN_TONE_PALETTE: StatusTone[] = [
  'new',
  'progress',
  'feedback',
  'waiting',
  'test',
  'resolved',
  'paused',
  'default',
];

function normalizeStatusName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function nameMatches(key: string, patterns: string[]): boolean {
  return patterns.some((pattern) => key.includes(pattern));
}

export function inferToneFromName(name: string): StatusTone {
  const key = normalizeStatusName(name);

  if (nameMatches(key, ['closed', 'uzavren', 'archiv'])) return 'closed';
  if (nameMatches(key, ['reject', 'zamit', 'odmit'])) return 'rejected';
  if (nameMatches(key, ['new', 'novy', 'nov'])) return 'new';
  if (nameMatches(key, ['progress', 'probih', 'pracuj', 'develop', 'implement', 'resi'])) {
    return 'progress';
  }
  if (nameMatches(key, ['resolved', 'vyresen', 'complete', 'done', 'hotov'])) return 'resolved';
  if (nameMatches(key, ['feedback', 'zpetna', 'review', 'kontrol', 'konzult'])) return 'feedback';
  if (nameMatches(key, ['wait', 'cek', 'pending', 'client', 'klient'])) return 'waiting';
  if (nameMatches(key, ['test', 'qa', 'overov'])) return 'test';
  if (nameMatches(key, ['pause', 'pozast', 'hold', 'blok'])) return 'paused';

  return 'default';
}

export function autoAssignStatusTones(
  statuses: RedmineStatus[],
  existing: Record<number, StatusTone> = {},
  options: { preserveOverrides?: boolean } = { preserveOverrides: true },
): Record<number, StatusTone> {
  const preserveOverrides = options.preserveOverrides ?? true;
  const openStatuses = [...statuses].filter((status) => !status.isClosed).sort((a, b) => a.id - b.id);
  const openIndexById = new Map(openStatuses.map((status, index) => [status.id, index]));
  const result: Record<number, StatusTone> = {};

  for (const status of statuses) {
    if (preserveOverrides && existing[status.id]) {
      result[status.id] = existing[status.id];
      continue;
    }

    if (status.isClosed) {
      result[status.id] = 'closed';
      continue;
    }

    const inferred = inferToneFromName(status.name);
    if (inferred !== 'default') {
      result[status.id] = inferred;
      continue;
    }

    const index = openIndexById.get(status.id) ?? 0;
    result[status.id] = OPEN_TONE_PALETTE[index % OPEN_TONE_PALETTE.length];
  }

  return result;
}

export function resolveStatusTone(
  statusId: number,
  map: Record<number, StatusTone>,
  statusName?: string,
): StatusTone {
  if (map[statusId]) return map[statusId];
  if (statusName) return inferToneFromName(statusName);
  return 'default';
}

export function statusToneClass(tone: StatusTone): string {
  return `status-tone-${tone}`;
}

export function resolveStatusBadgeClass(
  statusId: number,
  statusName: string,
  map: Record<number, StatusTone>,
): string {
  return statusToneClass(resolveStatusTone(statusId, map, statusName));
}

export function isValidStatusTone(value: unknown): value is StatusTone {
  return typeof value === 'string' && STATUS_TONES.includes(value as StatusTone);
}

/** Real Redmine status IDs only — stubs (e.g. followed-issue placeholders) use id 0. */
export function hasMissingStatusToneIds(
  statusIds: Iterable<number>,
  toneMap: Record<number, StatusTone>,
): boolean {
  for (const id of statusIds) {
    if (id > 0 && !(id in toneMap)) return true;
  }
  return false;
}

export function sanitizeStatusTones(raw: Record<number, StatusTone> | undefined): Record<number, StatusTone> {
  const result: Record<number, StatusTone> = {};
  if (!raw) return result;

  for (const [key, value] of Object.entries(raw)) {
    const id = Number(key);
    if (Number.isFinite(id) && isValidStatusTone(value)) {
      result[id] = value;
    }
  }

  return result;
}
