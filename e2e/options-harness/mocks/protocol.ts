import type {
  AppState,
  GlobalSettings,
  RedmineInstance,
  RedmineStatus,
  RedmineTracker,
} from '@/src/shared/domain/types';
import { DEFAULT_GLOBAL_SETTINGS } from '@/src/shared/domain/types';
import { autoAssignStatusTones } from '@/src/shared/domain/status-tones';

const MOCK_STATUSES: RedmineStatus[] = [
  { id: 1, name: 'New', isClosed: false },
  { id: 2, name: 'In Progress', isClosed: false },
  { id: 3, name: 'Feedback', isClosed: false },
  { id: 4, name: 'Resolved', isClosed: false },
  { id: 5, name: 'Closed', isClosed: true },
];

const MOCK_TRACKERS: RedmineTracker[] = [
  { id: 1, name: 'Bug' },
  { id: 2, name: 'Feature' },
  { id: 3, name: 'Support' },
];

const seedInstance: RedmineInstance = {
  id: 'workspace-1',
  name: 'Demo Workspace',
  url: 'https://redmine.example.com',
  apiKey: 'demo-api-key',
  enabled: true,
  pollIntervalMin: 2,
  roles: [
    { role: 'assigned', enabled: true },
    { role: 'reported', enabled: true },
    { role: 'watched', enabled: false },
  ],
  filters: {
    statusIds: [1, 2],
    trackerIds: [],
    limit: 50,
  },
  notifications: {
    enabled: true,
    assigned: true,
    watched: false,
    groupByIssue: true,
    collapseGrouped: true,
    skipOwn: true,
  },
  statusTones: autoAssignStatusTones(MOCK_STATUSES),
};

const INSTANCES_KEY = '__e2e_instances';
const GLOBAL_KEY = '__e2e_global_settings';

type HarnessWindow = Window & {
  __e2eSavedInstances?: RedmineInstance[];
};

function harnessWindow(): HarnessWindow {
  return window as HarnessWindow;
}

function getInstances(): RedmineInstance[] {
  const raw = sessionStorage.getItem(INSTANCES_KEY);
  if (!raw) {
    const seeded = [structuredClone(seedInstance)];
    sessionStorage.setItem(INSTANCES_KEY, JSON.stringify(seeded));
    return seeded;
  }
  return JSON.parse(raw) as RedmineInstance[];
}

function setInstances(next: RedmineInstance[]): void {
  const cloned = structuredClone(next);
  sessionStorage.setItem(INSTANCES_KEY, JSON.stringify(cloned));
  harnessWindow().__e2eSavedInstances = cloned;
}

function getGlobalSettings(): GlobalSettings {
  const raw = sessionStorage.getItem(GLOBAL_KEY);
  if (!raw) return { ...DEFAULT_GLOBAL_SETTINGS };
  return { ...DEFAULT_GLOBAL_SETTINGS, ...(JSON.parse(raw) as Partial<GlobalSettings>) };
}

function buildState(): AppState {
  return {
    instances: structuredClone(getInstances()),
    cache: {},
    unread: [],
    activity: [],
    readKeys: [],
    lastNotified: {},
    lastNotifiedJournal: {},
    journalWatermarks: {},
    pollStates: {},
    ui: {
      activeInstanceId: getInstances()[0]?.id,
      activeRole: 'assigned',
      activeTab: 'activity',
      sortOrder: 'created',
      locale: 'en',
    },
  };
}

type MessageMap = {
  GET_STATE: () => AppState;
  GET_GLOBAL_SETTINGS: () => GlobalSettings;
  FETCH_METADATA: (data: { url: string; apiKey: string }) => {
    ok: boolean;
    statuses?: RedmineStatus[];
    trackers?: RedmineTracker[];
    error?: string;
  };
  TEST_CONNECTION: (data: { url: string; apiKey: string }) => {
    ok: boolean;
    userName?: string;
    userId?: number;
    error?: string;
  };
  SAVE_INSTANCES: (data: { instances: RedmineInstance[] }) => { ok: boolean; error?: string };
  SAVE_GLOBAL_SETTINGS: (data: { settings: GlobalSettings }) => { ok: boolean };
  SAVE_UI: () => { ok: boolean };
  INSTANCES_UPDATED: () => { ok: boolean };
  TEST_DESKTOP_NOTIFICATION: (data: { title: string; message: string }) => {
    ok: boolean;
    notificationId?: string;
    error?: 'permission_denied' | 'create_failed' | 'not_visible';
  };
};

export async function sendMessage<T extends keyof MessageMap>(
  type: T,
  data?: Parameters<MessageMap[T]>[0],
): Promise<ReturnType<MessageMap[T]>> {
  await new Promise((resolve) => setTimeout(resolve, 120));

  switch (type) {
    case 'GET_STATE':
      return buildState() as ReturnType<MessageMap[T]>;
    case 'GET_GLOBAL_SETTINGS':
      return getGlobalSettings() as ReturnType<MessageMap[T]>;
    case 'FETCH_METADATA':
      return {
        ok: true,
        statuses: MOCK_STATUSES,
        trackers: MOCK_TRACKERS,
      } as ReturnType<MessageMap[T]>;
    case 'TEST_CONNECTION':
      return { ok: true, userName: 'Demo User', userId: 1 } as ReturnType<MessageMap[T]>;
    case 'SAVE_INSTANCES': {
      const payload = data as { instances: RedmineInstance[] };
      setInstances(payload.instances);
      return { ok: true } as ReturnType<MessageMap[T]>;
    }
    case 'SAVE_GLOBAL_SETTINGS': {
      const payload = data as { settings: GlobalSettings };
      sessionStorage.setItem(GLOBAL_KEY, JSON.stringify(payload.settings));
      return { ok: true } as ReturnType<MessageMap[T]>;
    }
    case 'SAVE_UI':
    case 'INSTANCES_UPDATED':
      return { ok: true } as ReturnType<MessageMap[T]>;
    case 'TEST_DESKTOP_NOTIFICATION':
      return { ok: true, notificationId: 'e2e-test' } as ReturnType<MessageMap[T]>;
    default:
      throw new Error(`Unhandled harness message: ${String(type)}`);
  }
}

export const onMessage = () => undefined;
