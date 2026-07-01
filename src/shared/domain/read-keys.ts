import { unreadKey } from '@/src/lib/utils';
import { cacheKey } from '../storage/keys';
import type { ActivityEntry, CachedIssue, RedmineInstance } from './types';

export function collectValidReadKeys(
  activity: ActivityEntry[],
  cache: Record<string, CachedIssue[]>,
  instances: RedmineInstance[],
): Set<string> {
  const valid = new Set<string>();

  for (const entry of activity) {
    valid.add(entry.key);
  }

  for (const instance of instances) {
    for (const roleConfig of instance.roles) {
      for (const item of cache[cacheKey(instance.id, roleConfig.role)] ?? []) {
        valid.add(unreadKey(instance.id, item.issue.id, item.issue.updatedOn));
      }
    }
  }

  return valid;
}

export function pruneReadKeys(
  readKeys: string[],
  activity: ActivityEntry[],
  cache: Record<string, CachedIssue[]>,
  instances: RedmineInstance[],
): string[] {
  const valid = collectValidReadKeys(activity, cache, instances);
  return readKeys.filter((key) => valid.has(key));
}
