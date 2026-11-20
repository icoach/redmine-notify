import {
  buildFixtureActivities,
  buildMockAppState,
  demoInstance,
} from '../../fixtures/activity-threads';
import { buildIssueUrl } from '@/src/lib/utils';
import { formatIssuePlainText } from '@/src/shared/domain/issue-text';
import type { IssueDetail } from '@/src/shared/domain/types';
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
  FETCH_ISSUE_TEXT: (data: {
    instanceId: string;
    issueId: number;
  }) => { ok: boolean; text?: string; error?: string };
};

function mockIssueText(issueId: number): string {
  const entries = buildFixtureActivities().filter((entry) => entry.issueId === issueId);
  const latest = entries[0];
  const comments = entries.filter((entry) => entry.kind === 'comment');
  const detail: IssueDetail = {
    id: issueId,
    subject: latest?.issueSubject ?? `Issue #${issueId}`,
    description: '<p>Demo description for this issue.</p>',
    project: { id: 1, name: demoInstance.name },
    status: {
      id: latest?.statusId ?? 1,
      name: latest?.statusName ?? 'New',
    },
    priority: { id: 2, name: 'Normal' },
    tracker: { id: 1, name: latest?.trackerName ?? 'Bug' },
    author: { id: 1, name: 'Author' },
    assignedTo: { id: 2, name: 'Assignee' },
    createdOn: latest?.createdOn ?? new Date().toISOString(),
    updatedOn: latest?.createdOn ?? new Date().toISOString(),
    journals: comments.map((entry) => ({
      id: entry.journalId ?? 0,
      user: { id: 1, name: entry.userName },
      createdOn: entry.createdOn,
      notes: entry.message,
      details: [],
    })),
  };
  return formatIssuePlainText(detail, buildIssueUrl(demoInstance.url, issueId));
}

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
    case 'FETCH_ISSUE_TEXT': {
      const payload = data as { instanceId: string; issueId: number };
      await new Promise((resolve) => setTimeout(resolve, 200));
      const text = mockIssueText(payload.issueId);
      console.info(`[popup-harness] FETCH_ISSUE_TEXT #${payload.issueId}`);
      return { ok: true, text } as ReturnType<MessageMap[T]>;
    }
    default:
      throw new Error(`Unhandled harness message: ${String(type)}`);
  }
}

export const onMessage = () => undefined;
