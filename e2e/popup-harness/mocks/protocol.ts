import {
  buildMockAppState,
  demoInstance,
} from '../../fixtures/activity-threads';
import type {
  AppState,
  GlobalSettings,
  IssueRole,
  PopupTab,
} from '@/src/shared/domain/types';
import { DEFAULT_GLOBAL_SETTINGS } from '@/src/shared/domain/types';

const UI_KEY = '__e2e_popup_ui';
const READ_KEYS = '__e2e_popup_read_keys';

type UiPatch = {
  activeInstanceId?: string;
  activeRole?: IssueRole;
  activeTab?: PopupTab;
  sortOrder?: AppState['ui']['sortOrder'];
  locale?: AppState['ui']['locale'];
};

function getReadKeys(): Set<string> {
  const raw = sessionStorage.getItem(READ_KEYS);
  if (!raw) {
    const seeded = buildMockAppState().readKeys;
    sessionStorage.setItem(READ_KEYS, JSON.stringify(seeded));
    return new Set(seeded);
  }
  return new Set(JSON.parse(raw) as string[]);
}

function setReadKeys(keys: string[]): void {
  sessionStorage.setItem(READ_KEYS, JSON.stringify(keys));
}

function getUi(): UiPatch {
  const raw = sessionStorage.getItem(UI_KEY);
  if (!raw) return {};
  return JSON.parse(raw) as UiPatch;
}

function patchUi(patch: UiPatch): void {
  sessionStorage.setItem(
    UI_KEY,
    JSON.stringify({ ...getUi(), ...patch }),
  );
}

function buildState(): AppState {
  const base = buildMockAppState();
  const ui = { ...base.ui, ...getUi() };
  return {
    ...base,
    readKeys: [...getReadKeys()],
    ui,
  };
}

type MessageMap = {
  GET_STATE: () => AppState;
  GET_GLOBAL_SETTINGS: () => GlobalSettings;
  REFRESH_INSTANCE: (data: { instanceId: string }) => { ok: boolean; error?: string };
  REFRESH_ALL: () => { ok: boolean };
  MARK_ACTIVITY_READ: (data: { key: string }) => { ok: boolean };
  MARK_ALL_READ: () => { ok: boolean };
  SAVE_UI: (data: UiPatch) => { ok: boolean };
  OPEN_OPTIONS: () => { ok: boolean };
  OPEN_ISSUE: (data: { instanceId: string; issueId: number }) => { ok: boolean };
};

export async function sendMessage<T extends keyof MessageMap>(
  type: T,
  data?: Parameters<MessageMap[T]>[0],
): Promise<ReturnType<MessageMap[T]>> {
  await new Promise((resolve) => setTimeout(resolve, 80));

  switch (type) {
    case 'GET_STATE':
      return buildState() as ReturnType<MessageMap[T]>;
    case 'GET_GLOBAL_SETTINGS':
      return { ...DEFAULT_GLOBAL_SETTINGS } as ReturnType<MessageMap[T]>;
    case 'REFRESH_INSTANCE':
    case 'REFRESH_ALL':
      return { ok: true } as ReturnType<MessageMap[T]>;
    case 'MARK_ACTIVITY_READ': {
      const payload = data as { key: string };
      const next = getReadKeys();
      next.add(payload.key);
      setReadKeys([...next]);
      return { ok: true } as ReturnType<MessageMap[T]>;
    }
    case 'MARK_ALL_READ': {
      const allKeys = buildMockAppState().activity.map((entry) => entry.key);
      setReadKeys(allKeys);
      return { ok: true } as ReturnType<MessageMap[T]>;
    }
    case 'SAVE_UI': {
      patchUi(data as UiPatch);
      return { ok: true } as ReturnType<MessageMap[T]>;
    }
    case 'OPEN_OPTIONS':
      console.info('[popup-harness] OPEN_OPTIONS');
      return { ok: true } as ReturnType<MessageMap[T]>;
    case 'OPEN_ISSUE': {
      const payload = data as { instanceId: string; issueId: number };
      const instance = demoInstance;
      console.info(
        `[popup-harness] OPEN_ISSUE #${payload.issueId}`,
        `${instance.url}/issues/${payload.issueId}`,
      );
      return { ok: true } as ReturnType<MessageMap[T]>;
    }
    default:
      throw new Error(`Unhandled harness message: ${String(type)}`);
  }
}

export const onMessage = () => undefined;
