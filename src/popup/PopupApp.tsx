import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDistanceToNow } from 'date-fns';
import { cs, enUS } from 'date-fns/locale';
import { RefreshCw, Search } from 'lucide-react';
import {
  ActivityRow,
  NotificationsFooter,
  NotificationsHeader,
  PopupShell,
  PopupTabBar,
  RoleFilterBar,
  TaskListHeader,
  TaskRow,
} from '@/src/components/layout/notification-list';
import { Button } from '@/src/components/ui/button';
import { Input, Select } from '@/src/components/ui/input';
import { Skeleton } from '@/src/components/ui/card';
import { unreadKey } from '@/src/lib/utils';
import {
  countUnreadActivities,
  filterActivitiesForWorkspace,
} from '@/src/shared/domain/activity-tracker';
import { countUnreadByRole, orderIssuesByIds, sortIssues } from '@/src/shared/domain/unread-tracker';
import type { ActivityEntry, AppState, IssueRole, NormalizedIssue, PopupTab, SortOrder } from '@/src/shared/domain/types';
import { sendMessage } from '@/src/shared/messaging/protocol';

const dateLocales = { cs, en: enUS };
const COMPACT_LIMIT = 8;

export function PopupApp() {
  const { t, i18n } = useTranslation();
  const [state, setState] = useState<AppState | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const activityOrderRef = useRef<string[]>([]);
  const activityFingerprintRef = useRef('');
  const taskOrderRef = useRef<number[]>([]);
  const taskFingerprintRef = useRef('');

  const loadState = async () => {
    const next = await sendMessage('GET_STATE');
    setState(next);
    if (!next.ui.activeInstanceId && next.instances[0]) {
      await sendMessage('SAVE_UI', { activeInstanceId: next.instances[0].id });
      next.ui.activeInstanceId = next.instances[0].id;
    }
    if (!next.ui.activeTab) {
      await sendMessage('SAVE_UI', { activeTab: 'activity' });
      next.ui.activeTab = 'activity';
    }
    return next;
  };

  useEffect(() => {
    void (async () => {
      try {
        const current = await loadState();
        if (current.instances.length > 0) {
          const instanceId = current.ui.activeInstanceId ?? current.instances[0].id;
          const result = await sendMessage('REFRESH_INSTANCE', { instanceId });
          if (!result.ok && result.error) setError(result.error);
          await loadState();
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const activeInstance = useMemo(() => {
    if (!state) return undefined;
    return state.instances.find((i) => i.id === state.ui.activeInstanceId) ?? state.instances[0];
  }, [state]);

  const activeTab = state?.ui.activeTab ?? 'activity';
  const sortOrder = state?.ui.sortOrder ?? 'updated';
  const readSet = useMemo(() => new Set(state?.readKeys ?? []), [state?.readKeys]);

  const enabledRoles = useMemo(() => {
    if (!activeInstance) return [] as IssueRole[];
    return activeInstance.roles.filter((role) => role.enabled).map((role) => role.role);
  }, [activeInstance]);

  const activeRole = useMemo(() => {
    const preferred = state?.ui.activeRole ?? 'assigned';
    if (enabledRoles.includes(preferred)) return preferred;
    return enabledRoles[0] ?? 'assigned';
  }, [state?.ui.activeRole, enabledRoles]);

  const workspaceActivity = useMemo(() => {
    if (!state || !activeInstance) return [] as ActivityEntry[];
    return filterActivitiesForWorkspace(state.activity, activeInstance.id);
  }, [state, activeInstance]);

  const activityFingerprint = useMemo(() => {
    if (!activeInstance) return '';
    return `${activeInstance.id}:${workspaceActivity.map((entry) => entry.key).join('|')}`;
  }, [activeInstance, workspaceActivity]);

  const activities = useMemo(() => {
    if (activityFingerprint !== activityFingerprintRef.current) {
      activityFingerprintRef.current = activityFingerprint;
      activityOrderRef.current = workspaceActivity.map((entry) => entry.key);
    }

    const byKey = new Map(workspaceActivity.map((entry) => [entry.key, entry]));
    const ordered = activityOrderRef.current
      .map((key) => byKey.get(key))
      .filter((entry): entry is ActivityEntry => entry !== undefined);

    if (!search.trim()) return ordered;
    const q = search.toLowerCase();
    return ordered.filter(
      (entry) =>
        entry.issueSubject.toLowerCase().includes(q) ||
        entry.message.toLowerCase().includes(q) ||
        String(entry.issueId).includes(q) ||
        entry.userName.toLowerCase().includes(q),
    );
  }, [workspaceActivity, activityFingerprint, search]);

  const taskFingerprint = useMemo(() => {
    if (!state || !activeInstance) return '';
    const cached = state.cache[`${activeInstance.id}:${activeRole}`] ?? [];
    return `${activeInstance.id}:${activeRole}:tasks:${sortOrder}:${cached.map((c) => `${c.issue.id}:${c.issue.updatedOn}`).join('|')}`;
  }, [state, activeInstance, activeRole, sortOrder]);

  const tasks = useMemo(() => {
    if (!state || !activeInstance) return [] as NormalizedIssue[];
    const cached = state.cache[`${activeInstance.id}:${activeRole}`] ?? [];
    const normalized = cached.map((c) => c.issue);

    if (taskFingerprint !== taskFingerprintRef.current) {
      taskFingerprintRef.current = taskFingerprint;
      taskOrderRef.current = sortIssues(normalized, readSet, activeInstance.id, sortOrder).map((i) => i.id);
    }

    const ordered = orderIssuesByIds(normalized, taskOrderRef.current);
    if (!search.trim()) return ordered;
    const q = search.toLowerCase();
    return ordered.filter(
      (issue) =>
        issue.subject.toLowerCase().includes(q) ||
        String(issue.id).includes(q) ||
        issue.tracker.name.toLowerCase().includes(q) ||
        issue.status.name.toLowerCase().includes(q),
    );
  }, [state, activeInstance, activeRole, sortOrder, readSet, search, taskFingerprint]);

  const roleCounts = useMemo(() => {
    if (!state || !activeInstance) return {} as Record<string, number>;
    return Object.fromEntries(
      enabledRoles.map((role) => [role, countUnreadByRole(state.unread, activeInstance.id, role)]),
    );
  }, [state, activeInstance, enabledRoles]);

  const taskUnreadCount = useMemo(() => {
    if (!activeInstance) return 0;
    return roleCounts[activeRole] ?? 0;
  }, [activeInstance, activeRole, roleCounts]);

  const visibleActivities = expanded ? activities : activities.slice(0, COMPACT_LIMIT);
  const visibleTasks = expanded ? tasks : tasks.slice(0, COMPACT_LIMIT);
  const listCount = activeTab === 'activity' ? activities.length : tasks.length;

  const totalUnread = useMemo(() => {
    if (!state || !activeInstance) return 0;
    return countUnreadActivities(
      state.activity.filter((entry) => entry.instanceId === activeInstance.id),
      readSet,
    );
  }, [state, activeInstance, readSet]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      if (activeInstance) await sendMessage('REFRESH_INSTANCE', { instanceId: activeInstance.id });
      else await sendMessage('REFRESH_ALL');
      await loadState();
    } finally {
      setRefreshing(false);
    }
  };

  const handleInstanceChange = async (instanceId: string) => {
    await sendMessage('SAVE_UI', { activeInstanceId: instanceId });
    await loadState();
  };

  const handleTabChange = async (tab: PopupTab) => {
    await sendMessage('SAVE_UI', { activeTab: tab });
    setExpanded(false);
    setSearch('');
    await loadState();
  };

  const handleSortChange = async (value: SortOrder) => {
    await sendMessage('SAVE_UI', { sortOrder: value });
    await loadState();
  };

  const handleRoleChange = async (role: IssueRole) => {
    await sendMessage('SAVE_UI', { activeRole: role });
    setExpanded(false);
    setSearch('');
    await loadState();
  };

  const handleMarkActivityRead = async (entry: ActivityEntry) => {
    await sendMessage('MARK_ACTIVITY_READ', { key: entry.key });
    await loadState();
  };

  const handleMarkAllRead = async () => {
    await sendMessage('MARK_ALL_READ');
    await loadState();
  };

  const openInRedmine = async (instanceId: string, issueId: number, activityKey?: string) => {
    await sendMessage('OPEN_ISSUE', { instanceId, issueId });
    if (activityKey && !readSet.has(activityKey)) {
      await sendMessage('MARK_ACTIVITY_READ', { key: activityKey });
      await loadState();
    }
  };

  const openTaskInRedmine = async (issue: NormalizedIssue) => {
    if (!activeInstance) return;
    await sendMessage('OPEN_ISSUE', { instanceId: activeInstance.id, issueId: issue.id });
    const key = unreadKey(activeInstance.id, issue.id, issue.updatedOn);
    if (!readSet.has(key)) {
      await sendMessage('MARK_READ', {
        instanceId: activeInstance.id,
        issueId: issue.id,
        updatedOn: issue.updatedOn,
      });
      await loadState();
    }
  };

  const roleLabels = useMemo(
    () => Object.fromEntries(enabledRoles.map((role) => [role, t(`roles.${role}`)])),
    [enabledRoles, t],
  );

  const locale = dateLocales[i18n.language as 'cs' | 'en'] ?? enUS;
  const tabLabels = { activity: t('app.activity'), tasks: t('app.myTasks') };

  if (loading) {
    return (
      <PopupShell promoTagline={t('app.promoTagline')} promoCta={t('app.promoCta')}>
        <NotificationsHeader
          workspaceName="…"
          workspaces={[]}
          unreadCount={0}
          clearLabel=""
          onWorkspaceChange={() => {}}
          onClear={() => {}}
          onSettings={() => {}}
        />
        <PopupTabBar activeTab="activity" labels={tabLabels} onChange={() => {}} />
        <div className="space-y-3 p-4">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      </PopupShell>
    );
  }

  if (!state || state.instances.length === 0) {
    return (
      <PopupShell promoTagline={t('app.promoTagline')} promoCta={t('app.promoCta')}>
        <NotificationsHeader
          workspaceName="—"
          workspaces={[]}
          unreadCount={0}
          clearLabel=""
          onWorkspaceChange={() => {}}
          onClear={() => {}}
          onSettings={() => void sendMessage('OPEN_OPTIONS')}
        />
        <div className="popup-empty">
          <p>{t('app.emptyWorkspaces')}</p>
          <Button className="mt-4" onClick={() => void sendMessage('OPEN_OPTIONS')}>{t('app.addWorkspace')}</Button>
        </div>
      </PopupShell>
    );
  }

  return (
    <PopupShell promoTagline={t('app.promoTagline')} promoCta={t('app.promoCta')}>
      <NotificationsHeader
        workspaceName={activeInstance?.name ?? '—'}
        workspaces={state.instances.map((i) => ({ id: i.id, name: i.name }))}
        activeWorkspaceId={activeInstance?.id}
        unreadCount={activeTab === 'activity' ? totalUnread : taskUnreadCount}
        clearLabel={t('app.clearNotifications')}
        onWorkspaceChange={(id) => void handleInstanceChange(id)}
        onClear={() => void handleMarkAllRead()}
        onSettings={() => void sendMessage('OPEN_OPTIONS')}
      />

      <PopupTabBar activeTab={activeTab} labels={tabLabels} onChange={(tab) => void handleTabChange(tab)} />

      {(expanded || activeTab === 'tasks') && (
        <div className="popup-toolbar">
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#787c81]" />
              <Input className="pl-9" placeholder={t('app.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            {activeTab === 'tasks' && (
              <Select className="w-[130px]" value={sortOrder} onChange={(e) => void handleSortChange(e.target.value as SortOrder)}>
                {Object.keys(t('sort', { returnObjects: true }) as Record<string, string>).map((key) => (
                  <option key={key} value={key}>{t(`sort.${key as SortOrder}`)}</option>
                ))}
              </Select>
            )}
            <Button variant="ghost" size="icon" onClick={() => void handleRefresh()} disabled={refreshing} title={t('app.refresh')}>
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      )}

      {error && <p className="bg-[#fcd6d8] px-4 py-2 text-xs text-[#fc5c65]">{error}</p>}

      <div className="popup-list">
        {activeTab === 'activity' ? (
          visibleActivities.length === 0 ? (
            <p className="popup-empty">{t('app.noActivity')}</p>
          ) : (
            visibleActivities.map((entry) => (
              <ActivityRow
                key={entry.key}
                entry={entry}
                timeLabel={formatDistanceToNow(new Date(entry.createdOn), { addSuffix: true, locale })}
                unread={!readSet.has(entry.key)}
                commentLabel={t('app.newComment')}
                updateLabel={t('app.issueUpdated')}
                onOpenInRedmine={() => void openInRedmine(entry.instanceId, entry.issueId, entry.key)}
                onMarkRead={!readSet.has(entry.key) ? () => void handleMarkActivityRead(entry) : undefined}
              />
            ))
          )
        ) : (
          <>
            {enabledRoles.length > 1 && (
              <RoleFilterBar
                roles={enabledRoles}
                activeRole={activeRole}
                counts={roleCounts}
                labels={roleLabels}
                onChange={(role) => void handleRoleChange(role)}
              />
            )}
            <TaskListHeader labels={{ id: t('tasks.id'), subject: t('tasks.subject'), type: t('tasks.type'), status: t('tasks.status') }} />
            {visibleTasks.length === 0 ? (
              <p className="popup-empty">{t('app.noIssues')}</p>
            ) : (
              visibleTasks.map((issue) => (
                <TaskRow
                  key={issue.id}
                  issue={issue}
                  unread={!readSet.has(unreadKey(activeInstance!.id, issue.id, issue.updatedOn))}
                  typeLabel={t('app.openInRedmine')}
                  onOpenInRedmine={() => void openTaskInRedmine(issue)}
                />
              ))
            )}
          </>
        )}
      </div>

      {(listCount > COMPACT_LIMIT || expanded) && activeTab === 'activity' && (
        <NotificationsFooter
          label={expanded ? t('app.showLess') : t('app.showAllNotifications')}
          onClick={() => setExpanded((v) => !v)}
        />
      )}
      {activeTab === 'tasks' && listCount > COMPACT_LIMIT && (
        <NotificationsFooter
          label={expanded ? t('app.showLess') : t('app.showAllNotifications')}
          onClick={() => setExpanded((v) => !v)}
        />
      )}
    </PopupShell>
  );
}
