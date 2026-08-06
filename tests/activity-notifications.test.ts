import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActivityEntry, RedmineInstance } from '@/src/shared/domain/types';

const createDesktopNotification = vi.fn();
const canShowDesktopNotifications = vi.fn(async () => true);
const isPopupOpen = vi.fn(async () => false);

const lastNotifiedJournal: Record<string, Record<number, number>> = {};
const lastNotified: Record<string, Record<number, string>> = {};

vi.mock('@/src/shared/notifications/desktop', () => ({
  createDesktopNotification: (...args: unknown[]) => createDesktopNotification(...args),
}));

vi.mock('@/src/shared/permissions/host-access', () => ({
  canShowDesktopNotifications: () => canShowDesktopNotifications(),
  getMissingHostPatterns: vi.fn(async () => []),
}));

vi.mock('@/src/shared/storage/repository', () => ({
  storage: {
    getLastNotifiedJournal: vi.fn(async () => lastNotifiedJournal),
    saveLastNotifiedJournal: vi.fn(async (value: typeof lastNotifiedJournal) => {
      Object.assign(lastNotifiedJournal, value);
    }),
    getLastNotified: vi.fn(async () => lastNotified),
    saveLastNotified: vi.fn(async (value: typeof lastNotified) => {
      Object.assign(lastNotified, value);
    }),
  },
}));

vi.mock('@/src/shared/storage/popup-session', () => ({
  resetPopupSession: vi.fn(),
  isPopupOpen: () => isPopupOpen(),
}));

import { showActivityNotifications } from '@/src/background/services';

const instance: RedmineInstance = {
  id: 'ws-1',
  name: 'Acme',
  url: 'https://redmine.example.com',
  apiKey: 'key',
  enabled: true,
  pollIntervalMin: 5,
  roles: [
    { role: 'assigned', enabled: true },
    { role: 'reported', enabled: false },
    { role: 'watched', enabled: false },
  ],
  filters: { statusIds: [], trackerIds: [], limit: 50 },
  notifications: {
    enabled: true,
    assigned: true,
    watched: false,
    groupByIssue: true,
    collapseGrouped: true,
    skipOwn: true,
  },
  statusTones: {},
};

function commentActivity(overrides: Partial<ActivityEntry> = {}): ActivityEntry {
  return {
    key: 'ws-1:12:comment:99',
    instanceId: 'ws-1',
    issueId: 12,
    role: 'assigned',
    kind: 'comment',
    journalId: 99,
    userName: 'Ada',
    message: '<p>Hello</p>',
    issueSubject: 'Fix login',
    trackerName: 'Bug',
    statusName: 'New',
    statusId: 1,
    createdOn: '2026-08-04T10:00:00Z',
    ...overrides,
  };
}

describe('showActivityNotifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(lastNotifiedJournal)) delete lastNotifiedJournal[key];
    for (const key of Object.keys(lastNotified)) delete lastNotified[key];
    canShowDesktopNotifications.mockResolvedValue(true);
    isPopupOpen.mockResolvedValue(false);
    createDesktopNotification.mockResolvedValue({ ok: true, notificationId: 'id' });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends desktop notifications via the same helper as the test button', async () => {
    await showActivityNotifications(instance, [commentActivity()], 4);

    expect(createDesktopNotification).toHaveBeenCalledWith({
      title: '[Acme] #12 — Fix login',
      message: 'Ada: Hello',
      notificationId: 'ws-1:12:journal:99',
    });
    expect(lastNotifiedJournal['ws-1']?.[12]).toBe(99);
  });

  it('does not mark notified when create fails', async () => {
    createDesktopNotification.mockResolvedValue({ ok: false, error: 'not_visible' });

    await showActivityNotifications(instance, [commentActivity()], 4);

    expect(createDesktopNotification).toHaveBeenCalled();
    expect(lastNotifiedJournal['ws-1']?.[12]).toBeUndefined();
  });

  it('skips desktop notifications while the popup is open', async () => {
    isPopupOpen.mockResolvedValue(true);

    await showActivityNotifications(instance, [commentActivity()], 4);

    expect(createDesktopNotification).not.toHaveBeenCalled();
    expect(lastNotifiedJournal['ws-1']?.[12]).toBeUndefined();
  });
});
