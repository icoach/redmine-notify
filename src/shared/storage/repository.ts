import type { FollowedIssue } from '../domain/followed-issues';
import { sanitizeStatusTones } from '../domain/status-tones';
import { sanitizeGlobalSettings, sanitizeInstances } from '../domain/settings-validation';
import type {
  ActivityEntry,
  AppState,
  CachedIssue,
  GlobalSettings,
  InstancePollState,
  IssueRole,
  RedmineInstance,
  StatusTone,
  UnreadEntry,
} from '../domain/types';
import { DEFAULT_GLOBAL_SETTINGS } from '../domain/types';
import { STORAGE_KEYS, cacheKey } from './keys';

const ALL_ROLES: IssueRole[] = ['assigned', 'reported', 'watched'];

const DEFAULT_UI: AppState['ui'] = {
  activeRole: 'assigned',
  activeTab: 'activity',
  sortOrder: 'created',
  locale: 'en',
};

async function get<T>(key: string, fallback: T): Promise<T> {
  const result = await chrome.storage.local.get(key);
  return (result[key] as T | undefined) ?? fallback;
}

async function set<T>(key: string, value: T): Promise<void> {
  await chrome.storage.local.set({ [key]: value });
}

export class StorageRepository {
  async getInstances(): Promise<RedmineInstance[]> {
    const instances = await get(STORAGE_KEYS.instances, [] as RedmineInstance[]);
    return sanitizeInstances(instances);
  }

  async saveInstances(instances: RedmineInstance[]): Promise<void> {
    await set(STORAGE_KEYS.instances, sanitizeInstances(instances));
  }

  async getInstance(id: string): Promise<RedmineInstance | undefined> {
    const instances = await this.getInstances();
    return instances.find((i) => i.id === id);
  }

  async upsertInstance(instance: RedmineInstance): Promise<void> {
    const instances = await this.getInstances();
    const index = instances.findIndex((i) => i.id === instance.id);
    if (index >= 0) instances[index] = instance;
    else instances.push(instance);
    await this.saveInstances(instances);
  }

  /** Merge status tones onto the latest stored instance (avoids clobbering concurrent saves). */
  async patchInstanceStatusTones(
    instanceId: string,
    statusTones: Record<number, StatusTone>,
  ): Promise<RedmineInstance | undefined> {
    const instances = await this.getInstances();
    const index = instances.findIndex((i) => i.id === instanceId);
    if (index < 0) return undefined;

    instances[index] = {
      ...instances[index],
      statusTones: sanitizeStatusTones(statusTones),
    };
    await this.saveInstances(instances);
    return instances[index];
  }

  async patchInstanceCurrentUserId(
    instanceId: string,
    currentUserId: number,
  ): Promise<RedmineInstance | undefined> {
    const instances = await this.getInstances();
    const index = instances.findIndex((i) => i.id === instanceId);
    if (index < 0) return undefined;

    instances[index] = {
      ...instances[index],
      currentUserId,
    };
    await this.saveInstances(instances);
    return instances[index];
  }

  async deleteInstance(id: string): Promise<void> {
    const instances = (await this.getInstances()).filter((i) => i.id !== id);
    await this.saveInstances(instances);
  }

  async getCache(): Promise<Record<string, CachedIssue[]>> {
    return get(STORAGE_KEYS.cache, {} as Record<string, CachedIssue[]>);
  }

  async getCachedIssues(instanceId: string, role: IssueRole): Promise<CachedIssue[]> {
    const cache = await this.getCache();
    return cache[cacheKey(instanceId, role)] ?? [];
  }

  async setCachedIssues(instanceId: string, role: IssueRole, items: CachedIssue[]): Promise<void> {
    const cache = await this.getCache();
    cache[cacheKey(instanceId, role)] = items;
    await set(STORAGE_KEYS.cache, cache);
  }

  async getUnread(): Promise<UnreadEntry[]> {
    return get(STORAGE_KEYS.unread, [] as UnreadEntry[]);
  }

  async saveUnread(unread: UnreadEntry[]): Promise<void> {
    await set(STORAGE_KEYS.unread, unread);
  }

  async getReadKeys(): Promise<string[]> {
    return get(STORAGE_KEYS.readKeys, [] as string[]);
  }

  async saveReadKeys(readKeys: string[]): Promise<void> {
    await set(STORAGE_KEYS.readKeys, readKeys);
  }

  async getLastNotified(): Promise<Record<string, Record<number, string>>> {
    return get(STORAGE_KEYS.lastNotified, {} as Record<string, Record<number, string>>);
  }

  async saveLastNotified(value: Record<string, Record<number, string>>): Promise<void> {
    await set(STORAGE_KEYS.lastNotified, value);
  }

  async getLastNotifiedJournal(): Promise<Record<string, Record<number, number>>> {
    return get(STORAGE_KEYS.lastNotifiedJournal, {} as Record<string, Record<number, number>>);
  }

  async saveLastNotifiedJournal(value: Record<string, Record<number, number>>): Promise<void> {
    await set(STORAGE_KEYS.lastNotifiedJournal, value);
  }

  async getJournalWatermarks(): Promise<Record<string, Record<number, number>>> {
    return get(STORAGE_KEYS.journalWatermarks, {} as Record<string, Record<number, number>>);
  }

  async saveJournalWatermarks(value: Record<string, Record<number, number>>): Promise<void> {
    await set(STORAGE_KEYS.journalWatermarks, value);
  }

  async getFollowedIssues(): Promise<Record<string, FollowedIssue[]>> {
    return get(STORAGE_KEYS.followedIssues, {} as Record<string, FollowedIssue[]>);
  }

  async saveFollowedIssues(value: Record<string, FollowedIssue[]>): Promise<void> {
    await set(STORAGE_KEYS.followedIssues, value);
  }

  async getActivity(): Promise<ActivityEntry[]> {
    return get(STORAGE_KEYS.activity, [] as ActivityEntry[]);
  }

  async saveActivity(activity: ActivityEntry[]): Promise<void> {
    await set(STORAGE_KEYS.activity, activity);
  }

  async getPollStates(): Promise<Record<string, InstancePollState>> {
    return get(STORAGE_KEYS.pollStates, {} as Record<string, InstancePollState>);
  }

  async savePollState(state: InstancePollState): Promise<void> {
    const pollStates = await this.getPollStates();
    pollStates[state.instanceId] = state;
    await set(STORAGE_KEYS.pollStates, pollStates);
  }

  async getUi(): Promise<AppState['ui']> {
    const ui = await get(STORAGE_KEYS.ui, DEFAULT_UI);
    return { ...ui, locale: 'en' };
  }

  async saveUi(ui: Partial<AppState['ui']>): Promise<void> {
    const current = await this.getUi();
    await set(STORAGE_KEYS.ui, { ...current, ...ui, locale: 'en' });
  }

  async getGlobalSettings(): Promise<GlobalSettings> {
    const stored = await get(STORAGE_KEYS.globalSettings, DEFAULT_GLOBAL_SETTINGS);
    return sanitizeGlobalSettings(stored);
  }

  async saveGlobalSettings(settings: GlobalSettings): Promise<void> {
    await set(STORAGE_KEYS.globalSettings, sanitizeGlobalSettings(settings));
  }

  async removeInstanceData(instanceId: string): Promise<void> {
    const [
      cache,
      unread,
      activity,
      readKeys,
      lastNotified,
      lastNotifiedJournal,
      journalWatermarks,
      followedIssues,
      pollStates,
    ] = await Promise.all([
      this.getCache(),
      this.getUnread(),
      this.getActivity(),
      this.getReadKeys(),
      this.getLastNotified(),
      this.getLastNotifiedJournal(),
      this.getJournalWatermarks(),
      this.getFollowedIssues(),
      this.getPollStates(),
    ]);

    for (const role of ALL_ROLES) {
      delete cache[cacheKey(instanceId, role)];
    }

    delete lastNotified[instanceId];
    delete lastNotifiedJournal[instanceId];
    delete journalWatermarks[instanceId];
    delete followedIssues[instanceId];
    delete pollStates[instanceId];

    const prefix = `${instanceId}:`;
    await Promise.all([
      set(STORAGE_KEYS.cache, cache),
      set(
        STORAGE_KEYS.unread,
        unread.filter((entry) => entry.instanceId !== instanceId),
      ),
      set(
        STORAGE_KEYS.activity,
        activity.filter((entry) => entry.instanceId !== instanceId),
      ),
      set(
        STORAGE_KEYS.readKeys,
        readKeys.filter((key) => !key.startsWith(prefix)),
      ),
      set(STORAGE_KEYS.lastNotified, lastNotified),
      set(STORAGE_KEYS.lastNotifiedJournal, lastNotifiedJournal),
      set(STORAGE_KEYS.journalWatermarks, journalWatermarks),
      set(STORAGE_KEYS.followedIssues, followedIssues),
      set(STORAGE_KEYS.pollStates, pollStates),
    ]);
  }

  async getAppState(): Promise<AppState> {
    const [
      instances,
      cache,
      unread,
      activity,
      readKeys,
      lastNotified,
      lastNotifiedJournal,
      journalWatermarks,
      pollStates,
      ui,
    ] = await Promise.all([
      this.getInstances(),
      this.getCache(),
      this.getUnread(),
      this.getActivity(),
      this.getReadKeys(),
      this.getLastNotified(),
      this.getLastNotifiedJournal(),
      this.getJournalWatermarks(),
      this.getPollStates(),
      this.getUi(),
    ]);

    return {
      instances,
      cache,
      unread,
      activity,
      readKeys,
      lastNotified,
      lastNotifiedJournal,
      journalWatermarks,
      pollStates,
      ui,
    };
  }
}

export const storage = new StorageRepository();
