import { describe, expect, it } from 'vitest';
import {
  autoAssignStatusTones,
  hasMissingStatusToneIds,
  inferToneFromName,
  resolveStatusBadgeClass,
  resolveStatusTone,
  sanitizeStatusTones,
  statusToneClass,
} from '@/src/shared/domain/status-tones';
import type { RedmineStatus } from '@/src/shared/domain/types';

const sampleStatuses: RedmineStatus[] = [
  { id: 1, name: 'Nový', isClosed: false },
  { id: 2, name: 'Konzultace', isClosed: false },
  { id: 3, name: 'In Progress', isClosed: false },
  { id: 4, name: 'Closed', isClosed: true },
];

describe('inferToneFromName', () => {
  it('maps known names to tones', () => {
    expect(inferToneFromName('Nový')).toBe('new');
    expect(inferToneFromName('Konzultace')).toBe('feedback');
    expect(inferToneFromName('In Progress')).toBe('progress');
    expect(inferToneFromName('Closed')).toBe('closed');
  });
});

describe('autoAssignStatusTones', () => {
  it('assigns closed tone from API flag', () => {
    const map = autoAssignStatusTones(sampleStatuses, {}, { preserveOverrides: false });
    expect(map[4]).toBe('closed');
  });

  it('uses name heuristics for open statuses', () => {
    const map = autoAssignStatusTones(sampleStatuses, {}, { preserveOverrides: false });
    expect(map[1]).toBe('new');
    expect(map[2]).toBe('feedback');
    expect(map[3]).toBe('progress');
  });

  it('preserves user overrides when merging metadata', () => {
    const existing = { 2: 'waiting' as const };
    const map = autoAssignStatusTones(sampleStatuses, existing, { preserveOverrides: true });
    expect(map[2]).toBe('waiting');
    expect(map[1]).toBe('new');
  });

  it('assigns palette tones for unknown open names', () => {
    const statuses: RedmineStatus[] = [
      { id: 10, name: 'Custom A', isClosed: false },
      { id: 11, name: 'Custom B', isClosed: false },
    ];
    const map = autoAssignStatusTones(statuses, {}, { preserveOverrides: false });
    expect(map[10]).toBe('new');
    expect(map[11]).toBe('progress');
  });
});

describe('resolveStatusTone', () => {
  it('prefers statusId map over name fallback', () => {
    expect(resolveStatusTone(2, { 2: 'waiting' }, 'Konzultace')).toBe('waiting');
  });

  it('falls back to name when map entry is missing', () => {
    expect(resolveStatusTone(99, {}, 'Nový')).toBe('new');
  });
});

describe('resolveStatusBadgeClass', () => {
  it('returns CSS tone class', () => {
    expect(resolveStatusBadgeClass(1, 'Nový', { 1: 'new' })).toBe('status-tone-new');
    expect(statusToneClass('progress')).toBe('status-tone-progress');
  });
});

describe('hasMissingStatusToneIds', () => {
  it('ignores placeholder status id 0 from followed-issue stubs', () => {
    expect(hasMissingStatusToneIds([0], {})).toBe(false);
    expect(hasMissingStatusToneIds([0, 1], { 1: 'new' })).toBe(false);
  });

  it('detects missing real status ids', () => {
    expect(hasMissingStatusToneIds([2], { 1: 'new' })).toBe(true);
    expect(hasMissingStatusToneIds([1, 2], { 1: 'new', 2: 'progress' })).toBe(false);
  });
});

describe('sanitizeStatusTones', () => {
  it('drops invalid keys and values', () => {
    expect(
      sanitizeStatusTones({
        1: 'new',
        foo: 'progress',
        2: 'invalid-tone',
      } as never),
    ).toEqual({ 1: 'new' });
  });
});
