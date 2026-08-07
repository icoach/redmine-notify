export type IssueRole = 'assigned' | 'reported' | 'watched';

export type SortOrder = 'unread-first' | 'priority' | 'updated' | 'created';

export type PopupTab = 'activity' | 'tasks';

export type ActivityKind = 'comment' | 'update';

export type StatusTone =
  | 'new'
  | 'progress'
  | 'feedback'
  | 'waiting'
  | 'test'
  | 'resolved'
  | 'rejected'
  | 'paused'
  | 'closed'
  | 'default';

export interface RoleConfig {
  role: IssueRole;
  enabled: boolean;
}

export interface RedmineInstance {
  id: string;
  name: string;
  url: string;
  apiKey: string;
  enabled: boolean;
  pollIntervalMin: number;
  roles: RoleConfig[];
  filters: {
    statusIds: number[];
    trackerIds: number[];
    limit: number;
  };
  notifications: {
    enabled: boolean;
    assigned: boolean;
    watched: boolean;
    groupByIssue: boolean;
    collapseGrouped: boolean;
    skipOwn: boolean;
  };
  currentUserId?: number;
  statusTones: Record<number, StatusTone>;
}

export interface NormalizedIssue {
  id: number;
  subject: string;
  description: string;
  project: { id: number; name: string };
  status: { id: number; name: string };
  priority: { id: number; name: string };
  tracker: { id: number; name: string };
  author: { id: number; name: string };
  assignedTo?: { id: number; name: string };
  createdOn: string;
  updatedOn: string;
}

export interface JournalEntry {
  id: number;
  user: { id: number; name: string };
  createdOn: string;
  notes: string;
  details: Array<{ property: string; name: string; oldValue: string; newValue: string }>;
}

export interface IssueDetail extends NormalizedIssue {
  journals: JournalEntry[];
}

export interface CachedIssue {
  instanceId: string;
  role: IssueRole;
  issue: NormalizedIssue;
  fetchedAt: string;
}

export interface UnreadEntry {
  key: string;
  instanceId: string;
  issueId: number;
  updatedOn: string;
  role: IssueRole;
}

export interface ActivityEntry {
  key: string;
  instanceId: string;
  issueId: number;
  role: IssueRole;
  kind: ActivityKind;
  journalId?: number;
  userName: string;
  message: string;
  issueSubject: string;
  trackerName: string;
  statusName: string;
  statusId: number;
  createdOn: string;
}

export interface RedmineStatus {
  id: number;
  name: string;
  isClosed: boolean;
}

export interface RedmineTracker {
  id: number;
  name: string;
}

export interface InstancePollState {
  instanceId: string;
  lastPollAt?: string;
  lastError?: string;
  unreadCount: number;
}

export interface AppState {
  instances: RedmineInstance[];
  cache: Record<string, CachedIssue[]>;
  unread: UnreadEntry[];
  activity: ActivityEntry[];
  readKeys: string[];
  lastNotified: Record<string, Record<number, string>>;
  lastNotifiedJournal: Record<string, Record<number, number>>;
  journalWatermarks: Record<string, Record<number, number>>;
  pollStates: Record<string, InstancePollState>;
  ui: {
    activeInstanceId?: string;
    activeRole: IssueRole;
    activeTab: PopupTab;
    sortOrder: SortOrder;
    locale: 'en';
  };
}

export interface GlobalSettings {
  maxNotificationsPerCycle: number;
  /** Max activity threads (grouped) or rows (ungrouped) before "Show all". */
  activityThreadLimit: number;
  locale: 'en';
}

export const DEFAULT_GLOBAL_SETTINGS: GlobalSettings = {
  maxNotificationsPerCycle: 4,
  activityThreadLimit: 30,
  locale: 'en',
};

export const DEFAULT_ROLE_CONFIGS: RoleConfig[] = [
  { role: 'assigned', enabled: true },
  { role: 'reported', enabled: true },
  { role: 'watched', enabled: false },
];

export const DEFAULT_NOTIFICATION_SOURCES = {
  enabled: true,
  assigned: true,
  watched: false,
  groupByIssue: true,
  collapseGrouped: true,
  skipOwn: true,
} as const;

export function createDefaultInstance(partial?: Partial<RedmineInstance>): RedmineInstance {
  return {
    id: crypto.randomUUID(),
    name: '',
    url: '',
    apiKey: '',
    enabled: true,
    pollIntervalMin: 5,
    roles: DEFAULT_ROLE_CONFIGS.map((r) => ({ ...r })),
    filters: {
      statusIds: [],
      trackerIds: [],
      limit: 50,
    },
    notifications: { ...DEFAULT_NOTIFICATION_SOURCES },
    statusTones: {},
    ...partial,
  };
}

export const PRIORITY_COLORS: Record<string, string> = {
  immediate: 'bg-red-500/15 text-red-700 dark:text-red-300',
  urgent: 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
  high: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  normal: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  low: 'bg-muted text-muted-foreground',
};
