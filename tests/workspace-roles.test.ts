import { describe, expect, it } from 'vitest';
import { createDefaultInstance } from '@/src/shared/domain/types';
import {
  filterNotificationActivities,
  getEnabledTabRoles,
  getRolesToPoll,
  isNotificationSource,
  preferNotificationSourceRole,
} from '@/src/shared/domain/workspace-roles';

describe('workspace-roles', () => {
  it('keeps popup tabs independent from notification sources', () => {
    const instance = createDefaultInstance({
      roles: [
        { role: 'assigned', enabled: true },
        { role: 'reported', enabled: true },
        { role: 'watched', enabled: false },
      ],
      notifications: { enabled: true, assigned: false, watched: true, groupByIssue: true, collapseGrouped: true, skipOwn: true },
    });

    expect(getEnabledTabRoles(instance)).toEqual(['assigned', 'reported']);
    expect(getRolesToPoll(instance)).toEqual(['assigned', 'reported', 'watched']);
    expect(isNotificationSource(instance, 'assigned')).toBe(false);
    expect(isNotificationSource(instance, 'watched')).toBe(true);
    expect(isNotificationSource(instance, 'reported')).toBe(false);
  });

  it('filters activities to notification sources only', () => {
    const instance = createDefaultInstance({
      notifications: { enabled: true, assigned: true, watched: false, groupByIssue: true, collapseGrouped: true, skipOwn: true },
    });

    const filtered = filterNotificationActivities(instance, [
      { role: 'assigned' as const, key: 'a' },
      { role: 'watched' as const, key: 'w' },
      { role: 'reported' as const, key: 'r' },
    ]);

    expect(filtered.map((entry) => entry.key)).toEqual(['a']);
  });

  it('prefers notification-source role when merging detail queue entries', () => {
    const instance = createDefaultInstance({
      roles: [
        { role: 'assigned', enabled: true },
        { role: 'reported', enabled: true },
        { role: 'watched', enabled: false },
      ],
      notifications: { enabled: true, assigned: true, watched: false, groupByIssue: true, collapseGrouped: true, skipOwn: true },
    });

    expect(preferNotificationSourceRole(instance, 'reported', 'assigned')).toBe('assigned');
    expect(preferNotificationSourceRole(instance, 'assigned', 'reported')).toBe('assigned');
    expect(preferNotificationSourceRole(instance, 'reported', 'watched')).toBe('reported');
  });
});
