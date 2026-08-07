import { describe, expect, it } from 'vitest';
import { sanitizeGlobalSettings, sanitizeInstance } from '@/src/shared/domain/settings-validation';
import { createDefaultInstance, type RedmineInstance } from '@/src/shared/domain/types';

describe('settings-validation', () => {
  it('clamps global notification limits', () => {
    expect(sanitizeGlobalSettings({ locale: 'en', maxNotificationsPerCycle: 99 }).maxNotificationsPerCycle).toBe(10);
    expect(sanitizeGlobalSettings({ locale: 'xx' as 'en', maxNotificationsPerCycle: 0 }).locale).toBe('en');
  });

  it('defaults activityThreadLimit to 30 when missing and preserves custom values', () => {
    expect(
      sanitizeGlobalSettings({ locale: 'en', maxNotificationsPerCycle: 4 }).activityThreadLimit,
    ).toBe(30);
    expect(
      sanitizeGlobalSettings({
        locale: 'en',
        maxNotificationsPerCycle: 4,
        activityThreadLimit: 45,
      }).activityThreadLimit,
    ).toBe(45);
    expect(
      sanitizeGlobalSettings({
        locale: 'en',
        maxNotificationsPerCycle: 4,
        activityThreadLimit: 500,
      }).activityThreadLimit,
    ).toBe(100);
  });

  it('clamps instance poll and filter limits', () => {
    const instance = sanitizeInstance(createDefaultInstance({
      pollIntervalMin: 0,
      filters: { statusIds: [1, Number.NaN], trackerIds: [], limit: 500 },
    }));

    expect(instance.pollIntervalMin).toBe(1);
    expect(instance.filters.limit).toBe(100);
    expect(instance.filters.statusIds).toEqual([1]);
  });

  it('migrates legacy notification sources from roles', () => {
    const raw = createDefaultInstance({
      roles: [
        { role: 'assigned', enabled: true },
        { role: 'reported', enabled: true },
        { role: 'watched', enabled: true },
      ],
    });
    const legacy = {
      ...raw,
      notifications: { enabled: true },
    } as unknown as RedmineInstance;

    const instance = sanitizeInstance(legacy);
    expect(instance.notifications.assigned).toBe(true);
    expect(instance.notifications.watched).toBe(true);
  });

  it('defaults groupByIssue and collapseGrouped to true when missing', () => {
    const raw = createDefaultInstance();
    const legacy = {
      ...raw,
      notifications: { enabled: true, assigned: true, watched: false },
    } as unknown as RedmineInstance;

    const notifications = sanitizeInstance(legacy).notifications;
    expect(notifications.groupByIssue).toBe(true);
    expect(notifications.collapseGrouped).toBe(true);
    expect(notifications.skipOwn).toBe(true);
  });
});
