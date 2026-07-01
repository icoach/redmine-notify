import type { GlobalSettings, RedmineInstance } from './types';
import { DEFAULT_GLOBAL_SETTINGS } from './types';

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function sanitizeGlobalSettings(settings: GlobalSettings): GlobalSettings {
  return {
    locale: settings.locale === 'en' ? 'en' : 'cs',
    maxNotificationsPerCycle: clampInt(
      settings.maxNotificationsPerCycle,
      1,
      10,
      DEFAULT_GLOBAL_SETTINGS.maxNotificationsPerCycle,
    ),
  };
}

export function sanitizeInstance(instance: RedmineInstance): RedmineInstance {
  return {
    ...instance,
    pollIntervalMin: clampInt(instance.pollIntervalMin, 1, 60, 5),
    filters: {
      ...instance.filters,
      limit: clampInt(instance.filters.limit, 10, 100, 50),
      statusIds: instance.filters.statusIds.filter((id) => Number.isFinite(id)),
      trackerIds: instance.filters.trackerIds.filter((id) => Number.isFinite(id)),
    },
    notifications: {
      ...instance.notifications,
      statusIds: instance.notifications.statusIds.filter((id) => Number.isFinite(id)),
    },
  };
}

export function sanitizeInstances(instances: RedmineInstance[]): RedmineInstance[] {
  return instances.map(sanitizeInstance);
}
