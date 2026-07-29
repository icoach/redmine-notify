import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  canShowDesktopNotifications,
  getDesktopNotificationAccess,
  getDesktopNotificationStatus,
  hasNotificationPermission,
  requestNotificationPermission,
} from '@/src/shared/permissions/host-access';

type PermissionLevel = 'granted' | 'denied';

function mockChrome(options: {
  contains?: boolean;
  requestGranted?: boolean;
  level?: PermissionLevel | null;
}) {
  const contains = options.contains ?? false;
  const requestGranted = options.requestGranted ?? false;
  const level = options.level === undefined ? ('granted' as PermissionLevel) : options.level;

  const getPermissionLevel =
    level === null ? undefined : vi.fn(async () => level as PermissionLevel);

  vi.stubGlobal('chrome', {
    permissions: {
      contains: vi.fn(async () => contains),
      request: vi.fn(async () => requestGranted),
      remove: vi.fn(async () => true),
    },
    notifications: getPermissionLevel
      ? { getPermissionLevel }
      : {},
  });

  return {
    contains: chrome.permissions.contains as ReturnType<typeof vi.fn>,
    request: chrome.permissions.request as ReturnType<typeof vi.fn>,
    getPermissionLevel: getPermissionLevel as ReturnType<typeof vi.fn> | undefined,
  };
}

describe('desktop notification access', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('hasNotificationPermission reflects optional permission only', async () => {
    mockChrome({ contains: true, level: 'denied' });
    await expect(hasNotificationPermission()).resolves.toBe(true);
  });

  it('reports missing_permission when optional permission is absent', async () => {
    mockChrome({ contains: false });
    await expect(getDesktopNotificationAccess()).resolves.toEqual({
      ok: false,
      reason: 'missing_permission',
    });
    await expect(canShowDesktopNotifications()).resolves.toBe(false);
  });

  it('reports missing_permission when notifications API level is unavailable', async () => {
    mockChrome({ contains: true, level: null });
    await expect(getDesktopNotificationAccess()).resolves.toEqual({
      ok: false,
      reason: 'missing_permission',
    });
  });

  it('reports level_denied when Chrome notification level is denied', async () => {
    mockChrome({ contains: true, level: 'denied' });
    await expect(getDesktopNotificationAccess()).resolves.toEqual({
      ok: false,
      reason: 'level_denied',
    });
    await expect(canShowDesktopNotifications()).resolves.toBe(false);
  });

  it('reports ok when optional permission and level are granted', async () => {
    mockChrome({ contains: true, level: 'granted' });
    await expect(getDesktopNotificationAccess()).resolves.toEqual({ ok: true });
    await expect(canShowDesktopNotifications()).resolves.toBe(true);
    await expect(getDesktopNotificationStatus()).resolves.toEqual({
      optionalPermission: true,
      level: 'granted',
      canShow: true,
    });
  });

  it('exposes detailed status when level is denied', async () => {
    mockChrome({ contains: true, level: 'denied' });
    await expect(getDesktopNotificationStatus()).resolves.toEqual({
      optionalPermission: true,
      level: 'denied',
      canShow: false,
      reason: 'level_denied',
    });
  });

  it('requestNotificationPermission returns true when already fully granted', async () => {
    const api = mockChrome({ contains: true, level: 'granted' });
    await expect(requestNotificationPermission()).resolves.toBe(true);
    expect(api.request).not.toHaveBeenCalled();
  });

  it('requestNotificationPermission requests optional permission then re-verifies', async () => {
    const contains = vi
      .fn()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true);
    const getPermissionLevel = vi.fn(async () => 'granted' as PermissionLevel);
    const request = vi.fn(async () => true);

    vi.stubGlobal('chrome', {
      permissions: { contains, request, remove: vi.fn() },
      notifications: { getPermissionLevel },
    });

    await expect(requestNotificationPermission()).resolves.toBe(true);
    expect(request).toHaveBeenCalledWith({ permissions: ['notifications'] });
    expect(getPermissionLevel).toHaveBeenCalled();
  });

  it('requestNotificationPermission returns false when user denies optional permission', async () => {
    const api = mockChrome({ contains: false, requestGranted: false });
    await expect(requestNotificationPermission()).resolves.toBe(false);
    expect(api.request).toHaveBeenCalled();
  });

  it('requestNotificationPermission returns false when level stays denied after grant', async () => {
    const contains = vi
      .fn()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true);
    const getPermissionLevel = vi.fn(async () => 'denied' as PermissionLevel);
    const request = vi.fn(async () => true);

    vi.stubGlobal('chrome', {
      permissions: { contains, request, remove: vi.fn() },
      notifications: { getPermissionLevel },
    });

    await expect(requestNotificationPermission()).resolves.toBe(false);
  });

  it('requestNotificationPermission does not re-prompt when only level is denied', async () => {
    const api = mockChrome({ contains: true, level: 'denied', requestGranted: true });
    await expect(requestNotificationPermission()).resolves.toBe(false);
    expect(api.request).not.toHaveBeenCalled();
  });
});
