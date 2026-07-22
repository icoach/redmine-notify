import { parseWorkspaceUrl } from '@/src/lib/url-validation';

export async function collectOriginPatterns(urls: string[]): Promise<string[]> {
  const patterns = new Set<string>();
  for (const url of urls) {
    const parsed = parseWorkspaceUrl(url);
    if (parsed.ok) patterns.add(parsed.originPattern);
  }
  return [...patterns];
}

export async function getMissingHostPatterns(urls: string[]): Promise<string[]> {
  const patterns = await collectOriginPatterns(urls);
  const missing: string[] = [];

  for (const pattern of patterns) {
    const has = await chrome.permissions.contains({ origins: [pattern] });
    if (!has) missing.push(pattern);
  }

  return missing;
}

export async function requestHostPermissions(
  urls: string[],
): Promise<{ ok: true } | { ok: false; deniedPattern?: string }> {
  const missing = await getMissingHostPatterns(urls);
  if (missing.length === 0) return { ok: true };

  const granted = await chrome.permissions.request({ origins: missing });
  if (!granted) return { ok: false, deniedPattern: missing[0] };

  return { ok: true };
}

export async function hasNotificationPermission(): Promise<boolean> {
  return chrome.permissions.contains({ permissions: ['notifications'] });
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (await hasNotificationPermission()) return true;
  return chrome.permissions.request({ permissions: ['notifications'] });
}

export async function removeNotificationPermission(): Promise<void> {
  if (await hasNotificationPermission()) {
    await chrome.permissions.remove({ permissions: ['notifications'] });
  }
}
