import { defineExtensionMessaging } from '@webext-core/messaging';
import type {
  AppState,
  GlobalSettings,
  IssueRole,
  PopupTab,
  RedmineInstance,
  RedmineStatus,
  RedmineTracker,
} from '../domain/types';

export interface ProtocolMap {
  GET_STATE: () => AppState;
  GET_GLOBAL_SETTINGS: () => GlobalSettings;
  REFRESH_INSTANCE: (data: { instanceId: string }) => { ok: boolean; error?: string };
  REFRESH_ALL: () => { ok: boolean };
  MARK_READ: (data: { instanceId: string; issueId: number; updatedOn: string }) => { ok: boolean };
  MARK_ACTIVITY_READ: (data: { key: string }) => { ok: boolean };
  MARK_ALL_READ: () => { ok: boolean };
  INSTANCES_UPDATED: () => { ok: boolean };
  TEST_CONNECTION: (data: {
    url: string;
    apiKey: string;
  }) => { ok: boolean; userName?: string; userId?: number; error?: string };
  FETCH_METADATA: (data: {
    url: string;
    apiKey: string;
  }) => {
    ok: boolean;
    statuses?: RedmineStatus[];
    trackers?: RedmineTracker[];
    error?: string;
  };
  SAVE_INSTANCES: (data: { instances: RedmineInstance[] }) => { ok: boolean; error?: string };
  SAVE_GLOBAL_SETTINGS: (data: { settings: GlobalSettings }) => { ok: boolean };
  SAVE_UI: (data: {
    activeInstanceId?: string;
    activeRole?: IssueRole;
    activeTab?: PopupTab;
    sortOrder?: AppState['ui']['sortOrder'];
    locale?: AppState['ui']['locale'];
  }) => {
    ok: boolean;
  };
  OPEN_OPTIONS: () => { ok: boolean };
  OPEN_ISSUE: (data: { instanceId: string; issueId: number }) => { ok: boolean };
  FETCH_ISSUE_TEXT: (data: { instanceId: string; issueId: number }) => {
    ok: boolean;
    text?: string;
    error?: string;
  };
  TEST_DESKTOP_NOTIFICATION: (data: { title: string; message: string }) => {
    ok: boolean;
    notificationId?: string;
    error?: 'permission_denied' | 'create_failed' | 'not_visible';
  };
}

export const { sendMessage, onMessage } = defineExtensionMessaging<ProtocolMap>();
