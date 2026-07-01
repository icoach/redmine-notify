export const STORAGE_KEYS = {
  instances: 'instances',
  cache: 'cache',
  unread: 'unread',
  readKeys: 'readKeys',
  lastNotified: 'lastNotified',
  lastNotifiedJournal: 'lastNotifiedJournal',
  journalWatermarks: 'journalWatermarks',
  activity: 'activity',
  pollStates: 'pollStates',
  ui: 'ui',
  globalSettings: 'globalSettings',
} as const;

export function cacheKey(instanceId: string, role: string): string {
  return `${instanceId}:${role}`;
}

export function lastNotifiedKey(instanceId: string): string {
  return instanceId;
}
