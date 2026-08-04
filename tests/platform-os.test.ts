import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getOsFamily,
  normalizeOsFamily,
  notificationOsHintKey,
} from '@/src/shared/platform/os';

describe('normalizeOsFamily', () => {
  it('maps Chrome platform OS values', () => {
    expect(normalizeOsFamily('win')).toBe('win');
    expect(normalizeOsFamily('mac')).toBe('mac');
    expect(normalizeOsFamily('cros')).toBe('cros');
    expect(normalizeOsFamily('linux')).toBe('linux');
    expect(normalizeOsFamily('openbsd')).toBe('linux');
    expect(normalizeOsFamily('android')).toBe('other');
    expect(normalizeOsFamily('fuchsia')).toBe('other');
  });
});

describe('notificationOsHintKey', () => {
  it('returns platform-specific i18n keys', () => {
    expect(notificationOsHintKey('win')).toBe('options.notificationOsHintWin');
    expect(notificationOsHintKey('mac')).toBe('options.notificationOsHintMac');
    expect(notificationOsHintKey('linux')).toBe('options.notificationOsHintLinux');
    expect(notificationOsHintKey('cros')).toBe('options.notificationOsHintCros');
    expect(notificationOsHintKey('other')).toBeNull();
  });
});

describe('getOsFamily', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses chrome.runtime.getPlatformInfo', async () => {
    vi.stubGlobal('chrome', {
      runtime: {
        getPlatformInfo: vi.fn(async () => ({ os: 'win', arch: 'x86-64' })),
      },
    });

    await expect(getOsFamily()).resolves.toBe('win');
  });

  it('falls back to other when getPlatformInfo is missing', async () => {
    vi.stubGlobal('chrome', { runtime: {} });
    await expect(getOsFamily()).resolves.toBe('other');
  });

  it('falls back to other when getPlatformInfo throws', async () => {
    vi.stubGlobal('chrome', {
      runtime: {
        getPlatformInfo: vi.fn(async () => {
          throw new Error('unavailable');
        }),
      },
    });

    await expect(getOsFamily()).resolves.toBe('other');
  });
});
