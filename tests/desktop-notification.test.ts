import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDesktopNotification } from '@/src/shared/notifications/desktop';

describe('createDesktopNotification', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns permission_denied when desktop alerts are blocked', async () => {
    vi.stubGlobal('chrome', {
      permissions: {
        contains: vi.fn(async () => false),
      },
      notifications: {
        getPermissionLevel: vi.fn(async () => 'granted'),
        create: vi.fn(),
        getAll: vi.fn(),
      },
      runtime: { getURL: (path: string) => `chrome-extension://id/${path}` },
    });

    await expect(
      createDesktopNotification({ title: 'T', message: 'M' }),
    ).resolves.toEqual({ ok: false, error: 'permission_denied' });
  });

  it('creates and verifies notification is registered', async () => {
    const create = vi.fn(async (id: string) => id);
    const getAll = vi.fn(async () => ({ 'redmine-notify:test': true }));

    vi.stubGlobal('chrome', {
      permissions: {
        contains: vi.fn(async () => true),
      },
      notifications: {
        getPermissionLevel: vi.fn(async () => 'granted'),
        create,
        getAll,
      },
      runtime: { getURL: (path: string) => `chrome-extension://id/${path}` },
    });

    await expect(
      createDesktopNotification({
        title: 'T',
        message: 'M',
        notificationId: 'redmine-notify:test',
      }),
    ).resolves.toEqual({ ok: true, notificationId: 'redmine-notify:test' });

    expect(create).toHaveBeenCalledWith(
      'redmine-notify:test',
      expect.objectContaining({
        type: 'basic',
        title: 'T',
        message: 'M',
        requireInteraction: true,
        priority: 2,
      }),
    );
  });

  it('returns not_visible when Chrome does not keep the notification', async () => {
    vi.stubGlobal('chrome', {
      permissions: {
        contains: vi.fn(async () => true),
      },
      notifications: {
        getPermissionLevel: vi.fn(async () => 'granted'),
        create: vi.fn(async (id: string) => id),
        getAll: vi.fn(async () => ({})),
      },
      runtime: { getURL: (path: string) => `chrome-extension://id/${path}` },
    });

    await expect(
      createDesktopNotification({
        title: 'T',
        message: 'M',
        notificationId: 'missing',
      }),
    ).resolves.toEqual({ ok: false, error: 'not_visible' });
  });
});
