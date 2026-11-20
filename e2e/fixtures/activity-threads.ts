import type {
  ActivityEntry,
  AppState,
  CachedIssue,
  NormalizedIssue,
  RedmineInstance,
} from '@/src/shared/domain/types';
import { autoAssignStatusTones } from '@/src/shared/domain/status-tones';

export const DEMO_INSTANCE_ID = 'workspace-1';

const DEMO_STATUSES = [
  { id: 1, name: 'Nový', isClosed: false },
  { id: 2, name: 'Konzultace', isClosed: false },
  { id: 3, name: 'Řeší se', isClosed: false },
  { id: 5, name: 'Closed', isClosed: true },
];

export const demoInstance: RedmineInstance = {
  id: DEMO_INSTANCE_ID,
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
  statusTones: autoAssignStatusTones(DEMO_STATUSES),
};

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

function daysAgo(days: number): string {
  return hoursAgo(days * 24);
}

function comment(
  issueId: number,
  journalId: number,
  partial: Partial<ActivityEntry> & Pick<ActivityEntry, 'userName' | 'message' | 'createdOn'>,
): ActivityEntry {
  const createdOn = partial.createdOn;
  return {
    key: `${DEMO_INSTANCE_ID}:comment:${issueId}:${journalId}`,
    instanceId: DEMO_INSTANCE_ID,
    issueId,
    role: 'assigned',
    kind: 'comment',
    journalId,
    issueSubject: partial.issueSubject ?? `Issue #${issueId}`,
    trackerName: partial.trackerName ?? 'Bug',
    statusName: partial.statusName ?? 'Konzultace',
    statusId: partial.statusId ?? 2,
    ...partial,
    createdOn,
  };
}

function update(
  issueId: number,
  updatedOn: string,
  partial: Partial<ActivityEntry> & Pick<ActivityEntry, 'userName'>,
): ActivityEntry {
  return {
    key: `${DEMO_INSTANCE_ID}:update:${issueId}:${updatedOn}`,
    instanceId: DEMO_INSTANCE_ID,
    issueId,
    role: 'assigned',
    kind: 'update',
    message: '',
    issueSubject: partial.issueSubject ?? `Issue #${issueId}`,
    trackerName: partial.trackerName ?? 'Bug',
    statusName: partial.statusName ?? 'Konzultace',
    statusId: partial.statusId ?? 2,
    createdOn: updatedOn,
    ...partial,
  };
}

/** Core thread scenarios for manual popup testing. */
export function buildFixtureActivities(): ActivityEntry[] {
  const thread19430: ActivityEntry[] = [
    comment(19430, 103, {
      userName: 'Martin Staněk',
      message:
        'Já bych to nechal v klidu ležet, uvidíme, jak se s tím popasuje GSC, jestli to bude brát jako soft 404 nebo jako přesměrování.',
      issueSubject: 'Přestat servírovat zastaralé sitemaps na cs/th/hu',
      statusName: 'Konzultace',
      createdOn: hoursAgo(14),
    }),
    comment(19430, 102, {
      userName: 'Michal Staněk',
      message:
        'Tak to by mělo fungovat. Já to chápu tak, že ty staré sitemapy se už neaktualizují a GSC…',
      issueSubject: 'Přestat servírovat zastaralé sitemaps na cs/th/hu',
      statusName: 'Konzultace',
      createdOn: hoursAgo(17),
    }),
    comment(19430, 101, {
      userName: 'Martin Staněk',
      message:
        'Já bych to nechal v klidu ležet, uvidíme, jak se s tím popasuje GSC, jestli to bude…',
      issueSubject: 'Přestat servírovat zastaralé sitemaps na cs/th/hu',
      statusName: 'Nový',
      statusId: 1,
      createdOn: hoursAgo(19),
    }),
  ];

  const single19388: ActivityEntry[] = [
    comment(19388, 201, {
      userName: 'Jana Nováková',
      message: 'Hotovo na stagingu, prosím o review před deployem na produkci.',
      issueSubject: 'Aktualizace robots.txt pro nové jazykové mutace',
      trackerName: 'Feature',
      statusName: 'Nový',
      statusId: 1,
      createdOn: hoursAgo(2),
    }),
  ];

  const thread19201: ActivityEntry[] = [
    comment(19201, 301, {
      userName: 'Petr Dvořák',
      message: 'Nasazeno. Po reindexu by měly zmizet z výsledků.',
      issueSubject: 'Přidat noindex na archivované kategorie',
      statusName: 'Konzultace',
      createdOn: daysAgo(1),
    }),
    update(19201, daysAgo(2), {
      userName: 'Eva Králová',
      issueSubject: 'Přidat noindex na archivované kategorie',
      statusName: 'Řeší se',
      statusId: 3,
    }),
  ];

  const filler: ActivityEntry[] = [];
  for (let i = 1; i <= 28; i += 1) {
    const issueId = 18000 + i;
    filler.push(
      comment(issueId, 1000 + i, {
        userName: `User ${i}`,
        message: `Filler notification ${i} for show-all limit testing.`,
        issueSubject: `Filler issue #${issueId}`,
        statusName: i % 3 === 0 ? 'Nový' : 'Konzultace',
        statusId: i % 3 === 0 ? 1 : 2,
        createdOn: hoursAgo(48 + i),
      }),
    );
  }

  return [...thread19430, ...single19388, ...thread19201, ...filler];
}

/** Keys marked read in the default fixture (older items in thread #19430). */
export function defaultReadKeys(activities: ActivityEntry[]): string[] {
  const readJournal = activities.find(
    (entry) => entry.issueId === 19430 && entry.journalId === 101,
  );
  return readJournal ? [readJournal.key] : [];
}

function issueFromActivity(entry: ActivityEntry): NormalizedIssue {
  return {
    id: entry.issueId,
    subject: entry.issueSubject,
    description: '',
    project: { id: 1, name: demoInstance.name },
    status: { id: entry.statusId, name: entry.statusName },
    priority: { id: 2, name: 'Normal' },
    tracker: { id: 1, name: entry.trackerName },
    author: { id: 1, name: entry.userName },
    createdOn: entry.createdOn,
    updatedOn: entry.createdOn,
  };
}

function buildFixtureCache(activity: ActivityEntry[]): Record<string, CachedIssue[]> {
  const seen = new Set<number>();
  const assigned: CachedIssue[] = [];
  for (const entry of activity) {
    if (seen.has(entry.issueId) || assigned.length >= 8) continue;
    seen.add(entry.issueId);
    assigned.push({
      instanceId: DEMO_INSTANCE_ID,
      role: 'assigned',
      issue: issueFromActivity(entry),
      fetchedAt: entry.createdOn,
    });
  }
  return { [`${DEMO_INSTANCE_ID}:assigned`]: assigned };
}

export function buildMockAppState(overrides?: Partial<AppState>): AppState {
  const activity = buildFixtureActivities();
  return {
    instances: [structuredClone(demoInstance)],
    cache: buildFixtureCache(activity),
    unread: [],
    activity,
    readKeys: defaultReadKeys(activity),
    lastNotified: {},
    lastNotifiedJournal: {},
    journalWatermarks: {},
    pollStates: {},
    ui: {
      activeInstanceId: DEMO_INSTANCE_ID,
      activeRole: 'assigned',
      activeTab: 'activity',
      sortOrder: 'created',
      locale: 'en',
    },
    ...overrides,
  };
}
