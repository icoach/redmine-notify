import type { GlobalSettings, IssueRole, RedmineInstance, RoleConfig } from './types';
import { DEFAULT_GLOBAL_SETTINGS, DEFAULT_NOTIFICATION_SOURCES, DEFAULT_ROLE_CONFIGS } from './types';
import { sanitizeStatusTones } from './status-tones';

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function roleEnabled(roles: RoleConfig[] | undefined, role: IssueRole): boolean | undefined {
  return roles?.find((entry) => entry.role === role)?.enabled;
}

function sanitizeRoles(roles: RoleConfig[] | undefined): RoleConfig[] {
  return DEFAULT_ROLE_CONFIGS.map((defaults) => ({
    role: defaults.role,
    enabled: roleEnabled(roles, defaults.role) ?? defaults.enabled,
  }));
}

export function sanitizeGlobalSettings(
  settings: Partial<GlobalSettings> | GlobalSettings,
): GlobalSettings {
  return {
    locale: 'en',
    maxNotificationsPerCycle: clampInt(
      settings.maxNotificationsPerCycle,
      1,
      10,
      DEFAULT_GLOBAL_SETTINGS.maxNotificationsPerCycle,
    ),
    activityThreadLimit: clampInt(
      settings.activityThreadLimit,
      10,
      100,
      DEFAULT_GLOBAL_SETTINGS.activityThreadLimit,
    ),
  };
}

export function sanitizeInstance(instance: RedmineInstance): RedmineInstance {
  const roles = sanitizeRoles(instance.roles);
  const legacyAssigned = roleEnabled(instance.roles, 'assigned');
  const legacyWatched = roleEnabled(instance.roles, 'watched');

  return {
    ...instance,
    pollIntervalMin: clampInt(instance.pollIntervalMin, 1, 60, 5),
    roles,
    filters: {
      ...instance.filters,
      limit: clampInt(instance.filters.limit, 10, 100, 50),
      statusIds: (instance.filters?.statusIds ?? []).filter((id) => Number.isFinite(id)),
      trackerIds: (instance.filters?.trackerIds ?? []).filter((id) => Number.isFinite(id)),
    },
    notifications: {
      enabled: instance.notifications?.enabled ?? DEFAULT_NOTIFICATION_SOURCES.enabled,
      assigned:
        instance.notifications?.assigned ??
        legacyAssigned ??
        DEFAULT_NOTIFICATION_SOURCES.assigned,
      watched:
        instance.notifications?.watched ??
        legacyWatched ??
        DEFAULT_NOTIFICATION_SOURCES.watched,
      groupByIssue:
        instance.notifications?.groupByIssue ?? DEFAULT_NOTIFICATION_SOURCES.groupByIssue,
      collapseGrouped:
        instance.notifications?.collapseGrouped ?? DEFAULT_NOTIFICATION_SOURCES.collapseGrouped,
      skipOwn: instance.notifications?.skipOwn ?? DEFAULT_NOTIFICATION_SOURCES.skipOwn,
    },
    currentUserId:
      typeof instance.currentUserId === 'number' && Number.isFinite(instance.currentUserId)
        ? instance.currentUserId
        : undefined,
    statusTones: sanitizeStatusTones(instance.statusTones),
  };
}

export function sanitizeInstances(instances: RedmineInstance[]): RedmineInstance[] {
  return instances.map(sanitizeInstance);
}
