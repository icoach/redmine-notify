/** Normalized OS families used for user-facing guidance. */
export type OsFamily = 'win' | 'mac' | 'linux' | 'cros' | 'other';

type ChromePlatformOs = chrome.runtime.PlatformOs;

export function normalizeOsFamily(os: ChromePlatformOs | string): OsFamily {
  switch (os) {
    case 'win':
      return 'win';
    case 'mac':
      return 'mac';
    case 'cros':
      return 'cros';
    case 'linux':
    case 'openbsd':
      return 'linux';
    default:
      return 'other';
  }
}

/** Resolve the host OS via the extension runtime (falls back to `other`). */
export async function getOsFamily(): Promise<OsFamily> {
  const getPlatformInfo = chrome.runtime?.getPlatformInfo;
  if (!getPlatformInfo) return 'other';

  try {
    const info = await getPlatformInfo();
    return normalizeOsFamily(info.os);
  } catch {
    return 'other';
  }
}

/** i18n key for OS-level notification guidance, or null when none applies. */
export function notificationOsHintKey(
  os: OsFamily,
): 'options.notificationOsHintWin' | 'options.notificationOsHintMac' | 'options.notificationOsHintLinux' | 'options.notificationOsHintCros' | null {
  switch (os) {
    case 'win':
      return 'options.notificationOsHintWin';
    case 'mac':
      return 'options.notificationOsHintMac';
    case 'linux':
      return 'options.notificationOsHintLinux';
    case 'cros':
      return 'options.notificationOsHintCros';
    default:
      return null;
  }
}
