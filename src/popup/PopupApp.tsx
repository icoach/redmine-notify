import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityThreadRow,
  NotificationsFooter,
  NotificationsHeader,
  PopupShell,
  PopupTabBar,
  RoleFilterBar,
  TaskListHeader,
  TaskRow,
  type IssueCopyStatus,
} from "@/src/components/layout/notification-list";
import { Button } from "@/src/components/ui/button";
import { Skeleton } from "@/src/components/ui/card";
import {
  countUnreadActivities,
  filterActivitiesForWorkspace,
  groupActivities,
} from "@/src/shared/domain/activity-tracker";
import {
  orderIssuesByIds,
  sortIssues,
} from "@/src/shared/domain/unread-tracker";
import type {
  ActivityEntry,
  AppState,
  GlobalSettings,
  IssueRole,
  NormalizedIssue,
  PopupTab,
} from "@/src/shared/domain/types";
import { DEFAULT_GLOBAL_SETTINGS } from "@/src/shared/domain/types";
import { sendMessage } from "@/src/shared/messaging/protocol";
import {
  formatAbsoluteTimestamp,
  formatShortRelativeTime,
  stripHtml,
} from "@/src/lib/utils";

const TASK_SORT_ORDER = "created" as const;
const COPY_FEEDBACK_MS = 2000;

export function PopupApp() {
  const { t } = useTranslation();
  const [state, setState] = useState<AppState | null>(null);
  const [globalSettings, setGlobalSettings] = useState<GlobalSettings>(
    DEFAULT_GLOBAL_SETTINGS,
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  /** User toggles only; missing key → use collapseGrouped default. */
  const [threadCollapseOverrides, setThreadCollapseOverrides] = useState<
    Record<string, boolean>
  >({});
  const activityOrderRef = useRef<string[]>([]);
  const activityFingerprintRef = useRef("");
  const taskOrderRef = useRef<number[]>([]);
  const taskFingerprintRef = useRef("");
  const copyTimerRef = useRef<number>(0);
  const [copyState, setCopyState] = useState<{
    issueId: number;
    status: Exclude<IssueCopyStatus, "idle">;
  } | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    error?: boolean;
  } | null>(null);

  const loadState = async () => {
    const [next, settings] = await Promise.all([
      sendMessage("GET_STATE"),
      sendMessage("GET_GLOBAL_SETTINGS"),
    ]);
    setState(next);
    setGlobalSettings(settings);
    if (!next.ui.activeInstanceId && next.instances[0]) {
      await sendMessage("SAVE_UI", { activeInstanceId: next.instances[0].id });
      next.ui.activeInstanceId = next.instances[0].id;
    }
    if (!next.ui.activeTab) {
      await sendMessage("SAVE_UI", { activeTab: "activity" });
      next.ui.activeTab = "activity";
    }
    return next;
  };

  useEffect(() => {
    void (async () => {
      try {
        const current = await loadState();
        if (current.instances.length > 0) {
          const instanceId =
            current.ui.activeInstanceId ?? current.instances[0].id;
          const result = await sendMessage("REFRESH_INSTANCE", { instanceId });
          if (!result.ok && result.error) setError(result.error);
          await loadState();
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const activeInstance = useMemo(() => {
    if (!state) return undefined;
    return (
      state.instances.find((i) => i.id === state.ui.activeInstanceId) ??
      state.instances[0]
    );
  }, [state]);

  const statusTones = activeInstance?.statusTones ?? {};

  const activeTab = state?.ui.activeTab ?? "activity";
  const readSet = useMemo(
    () => new Set(state?.readKeys ?? []),
    [state?.readKeys],
  );

  const enabledRoles = useMemo(() => {
    if (!activeInstance) return [] as IssueRole[];
    return activeInstance.roles
      .filter((role) => role.enabled)
      .map((role) => role.role);
  }, [activeInstance]);

  const activeRole = useMemo(() => {
    const preferred = state?.ui.activeRole ?? "assigned";
    if (enabledRoles.includes(preferred)) return preferred;
    return enabledRoles[0] ?? "assigned";
  }, [state?.ui.activeRole, enabledRoles]);

  const workspaceActivity = useMemo(() => {
    if (!state || !activeInstance) return [] as ActivityEntry[];
    return filterActivitiesForWorkspace(state.activity, activeInstance.id);
  }, [state, activeInstance]);

  const activityFingerprint = useMemo(() => {
    if (!activeInstance) return "";
    return `${activeInstance.id}:${workspaceActivity.map((entry) => entry.key).join("|")}`;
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
    const matchingIssues = new Set(
      ordered
        .filter(
          (entry) =>
            entry.issueSubject.toLowerCase().includes(q) ||
            stripHtml(entry.message).toLowerCase().includes(q) ||
            String(entry.issueId).includes(q) ||
            entry.userName.toLowerCase().includes(q) ||
            entry.statusName.toLowerCase().includes(q),
        )
        .map((entry) => `${entry.instanceId}:${entry.issueId}`),
    );
    return ordered.filter((entry) =>
      matchingIssues.has(`${entry.instanceId}:${entry.issueId}`),
    );
  }, [workspaceActivity, activityFingerprint, search]);

  const taskFingerprint = useMemo(() => {
    if (!state || !activeInstance) return "";
    const cached = state.cache[`${activeInstance.id}:${activeRole}`] ?? [];
    return `${activeInstance.id}:${activeRole}:tasks:${cached.map((c) => `${c.issue.id}:${c.issue.updatedOn}`).join("|")}`;
  }, [state, activeInstance, activeRole]);

  const tasks = useMemo(() => {
    if (!state || !activeInstance) return [] as NormalizedIssue[];
    const cached = state.cache[`${activeInstance.id}:${activeRole}`] ?? [];
    const normalized = cached.map((c) => c.issue);

    if (taskFingerprint !== taskFingerprintRef.current) {
      taskFingerprintRef.current = taskFingerprint;
      taskOrderRef.current = sortIssues(
        normalized,
        new Set(),
        activeInstance.id,
        TASK_SORT_ORDER,
      ).map((i) => i.id);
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
  }, [state, activeInstance, activeRole, search, taskFingerprint]);

  const roleCounts = useMemo(() => {
    if (!state || !activeInstance) return {} as Record<string, number>;
    return Object.fromEntries(
      enabledRoles.map((role) => [
        role,
        (state.cache[`${activeInstance.id}:${role}`] ?? []).length,
      ]),
    );
  }, [state, activeInstance, enabledRoles]);

  const groupByIssue = activeInstance?.notifications.groupByIssue ?? true;
  const collapseGrouped = activeInstance?.notifications.collapseGrouped ?? true;
  const compactLimit = globalSettings.activityThreadLimit;

  useEffect(() => {
    setThreadCollapseOverrides({});
  }, [activeInstance?.id, collapseGrouped, groupByIssue]);

  useEffect(() => {
    setExpanded(false);
  }, [activeInstance?.id, groupByIssue, compactLimit, activeTab]);

  useEffect(() => {
    return () => window.clearTimeout(copyTimerRef.current);
  }, []);

  const threads = useMemo(
    () => groupActivities(activities, groupByIssue),
    [activities, groupByIssue],
  );
  const visibleThreads = expanded ? threads : threads.slice(0, compactLimit);
  const visibleTasks = expanded ? tasks : tasks.slice(0, compactLimit);
  const listCount = activeTab === "activity" ? threads.length : tasks.length;

  const isThreadCollapsed = (threadKey: string, hasOlder: boolean) => {
    if (!hasOlder) return false;
    if (threadKey in threadCollapseOverrides) return threadCollapseOverrides[threadKey];
    return collapseGrouped;
  };

  const toggleThread = (threadKey: string, currentlyCollapsed: boolean) => {
    setThreadCollapseOverrides((prev) => ({
      ...prev,
      [threadKey]: !currentlyCollapsed,
    }));
  };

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
      if (activeInstance)
        await sendMessage("REFRESH_INSTANCE", {
          instanceId: activeInstance.id,
        });
      else await sendMessage("REFRESH_ALL");
      await loadState();
    } finally {
      setRefreshing(false);
    }
  };

  const handleInstanceChange = async (instanceId: string) => {
    await sendMessage("SAVE_UI", { activeInstanceId: instanceId });
    await loadState();
  };

  const handleTabChange = async (tab: PopupTab) => {
    await sendMessage("SAVE_UI", { activeTab: tab });
    setExpanded(false);
    setSearch("");
    await loadState();
  };

  const handleRoleChange = async (role: IssueRole) => {
    await sendMessage("SAVE_UI", { activeRole: role });
    setExpanded(false);
    setSearch("");
    await loadState();
  };

  const markActivityReadIfUnread = async (activityKey?: string) => {
    if (!activityKey || readSet.has(activityKey)) return;
    await sendMessage("MARK_ACTIVITY_READ", { key: activityKey });
    await loadState();
  };

  const handleMarkActivityRead = async (entry: ActivityEntry) => {
    await markActivityReadIfUnread(entry.key);
  };

  const handleMarkAllRead = async () => {
    await sendMessage("MARK_ALL_READ");
    await loadState();
  };

  const openInRedmine = async (
    instanceId: string,
    issueId: number,
    activityKey?: string,
  ) => {
    await markActivityReadIfUnread(activityKey);
    await sendMessage("OPEN_ISSUE", { instanceId, issueId });
  };

  const openTaskInRedmine = async (issue: NormalizedIssue) => {
    if (!activeInstance) return;
    await sendMessage("OPEN_ISSUE", {
      instanceId: activeInstance.id,
      issueId: issue.id,
    });
  };

  const copyStatusFor = (issueId: number): IssueCopyStatus => {
    if (copyState?.issueId !== issueId) return "idle";
    return copyState.status;
  };

  const handleCopyIssue = async (
    instanceId: string,
    issueId: number,
    activityKey?: string,
  ) => {
    window.clearTimeout(copyTimerRef.current);
    setCopyState({ issueId, status: "loading" });
    void markActivityReadIfUnread(activityKey);
    try {
      const result = await sendMessage("FETCH_ISSUE_TEXT", {
        instanceId,
        issueId,
      });
      if (!result.ok || !result.text) {
        throw new Error(result.error ?? "Failed to copy");
      }
      await navigator.clipboard.writeText(result.text);
      setCopyState({ issueId, status: "copied" });
      setToast({ message: `${t("app.copied")} #${issueId}` });
    } catch {
      setCopyState({ issueId, status: "error" });
      setToast({ message: t("app.copyFailed"), error: true });
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopyState(null);
      setToast(null);
    }, COPY_FEEDBACK_MS);
  };

  const roleLabels = useMemo(
    () =>
      Object.fromEntries(
        enabledRoles.map((role) => [role, t(`roles.${role}`)]),
      ),
    [enabledRoles, t],
  );

  const tabLabels = { activity: t("app.activity"), tasks: t("app.myTasks") };

  if (loading) {
    return (
      <PopupShell
        promoTagline={t("app.promoTagline")}
        promoDisclosure={t("app.promoDisclosure")}
        promoCta={t("app.promoCta")}
        toast={toast}
      >
        <NotificationsHeader
          workspaceName="…"
          workspaces={[]}
          unreadCount={0}
          clearLabel=""
          onWorkspaceChange={() => {}}
          onClear={() => {}}
          onSettings={() => {}}
        />
        <PopupTabBar
          activeTab="activity"
          labels={tabLabels}
          onChange={() => {}}
        />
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
      <PopupShell
        promoTagline={t("app.promoTagline")}
        promoDisclosure={t("app.promoDisclosure")}
        promoCta={t("app.promoCta")}
        toast={toast}
      >
        <NotificationsHeader
          workspaceName="—"
          workspaces={[]}
          unreadCount={0}
          clearLabel=""
          onWorkspaceChange={() => {}}
          onClear={() => {}}
          onSettings={() => void sendMessage("OPEN_OPTIONS")}
        />
        <div className="popup-empty">
          <p>{t("app.emptyWorkspaces")}</p>
          <Button
            className="mt-4"
            onClick={() => void sendMessage("OPEN_OPTIONS")}
          >
            {t("app.addWorkspace")}
          </Button>
        </div>
      </PopupShell>
    );
  }

  return (
    <PopupShell
      promoTagline={t("app.promoTagline")}
      promoDisclosure={t("app.promoDisclosure")}
      promoCta={t("app.promoCta")}
      toast={toast}
    >
      <NotificationsHeader
        workspaceName={activeInstance?.name ?? "—"}
        workspaces={state.instances.map((i) => ({ id: i.id, name: i.name }))}
        activeWorkspaceId={activeInstance?.id}
        unreadCount={activeTab === "activity" ? totalUnread : 0}
        clearLabel={t("app.clearNotifications")}
        onWorkspaceChange={(id) => void handleInstanceChange(id)}
        onClear={() => void handleMarkAllRead()}
        onSettings={() => void sendMessage("OPEN_OPTIONS")}
      />

      <PopupTabBar
        key={activeTab}
        activeTab={activeTab}
        labels={tabLabels}
        onChange={(tab) => void handleTabChange(tab)}
        search={search}
        searchPlaceholder={t("app.search")}
        onSearchChange={setSearch}
        onRefresh={() => void handleRefresh()}
        refreshing={refreshing}
        refreshTitle={t("app.refresh")}
      />

      {error && (
        <p className="bg-[#fcd6d8] px-4 py-2 text-xs text-[#fc5c65]">{error}</p>
      )}

      <div className="popup-list">
        {activeTab === "activity" ? (
          visibleThreads.length === 0 ? (
            <p className="popup-empty">{t("app.noActivity")}</p>
          ) : (
            visibleThreads.map((thread) => {
              const collapsed = isThreadCollapsed(
                thread.key,
                thread.older.length > 0,
              );
              return (
                <ActivityThreadRow
                  key={thread.key}
                  thread={thread}
                  collapsed={collapsed}
                  onToggle={() => toggleThread(thread.key, collapsed)}
                  isUnread={(key) => !readSet.has(key)}
                  timeLabel={(entry) =>
                    formatShortRelativeTime(new Date(entry.createdOn))
                  }
                  timeTitle={(entry) =>
                    formatAbsoluteTimestamp(new Date(entry.createdOn))
                  }
                  updateLabel={t("app.issueUpdated")}
                  onOpenInRedmine={(entry) =>
                    void openInRedmine(entry.instanceId, entry.issueId, entry.key)
                  }
                  onCopyIssue={(entry) =>
                    void handleCopyIssue(
                      entry.instanceId,
                      entry.issueId,
                      entry.key,
                    )
                  }
                  copyStatusFor={copyStatusFor}
                  copyLabel={t("app.copyIssue")}
                  copiedLabel={t("app.copied")}
                  openLabel={t("app.openInRedmine")}
                  onMarkRead={(entry) => void handleMarkActivityRead(entry)}
                  statusTones={statusTones}
                />
              );
            })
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
            <TaskListHeader
              labels={{
                id: t("tasks.id"),
                subject: t("tasks.subject"),
                type: t("tasks.type"),
                status: t("tasks.status"),
              }}
            />
            {visibleTasks.length === 0 ? (
              <p className="popup-empty">{t("app.noIssues")}</p>
            ) : (
              visibleTasks.map((issue) => (
                <TaskRow
                  key={issue.id}
                  issue={issue}
                  onOpenInRedmine={() => void openTaskInRedmine(issue)}
                  onCopyIssue={() => {
                    if (!activeInstance) return;
                    void handleCopyIssue(activeInstance.id, issue.id);
                  }}
                  copyStatus={copyStatusFor(issue.id)}
                  copyLabel={t("app.copyIssue")}
                  copiedLabel={t("app.copied")}
                  openLabel={t("app.openInRedmine")}
                  statusTones={statusTones}
                />
              ))
            )}
          </>
        )}
      </div>

      {(listCount > compactLimit || expanded) && activeTab === "activity" && (
        <NotificationsFooter
          label={expanded ? t("app.showLess") : t("app.showAllNotifications")}
          onClick={() => setExpanded((v) => !v)}
        />
      )}
      {activeTab === "tasks" && listCount > compactLimit && (
        <NotificationsFooter
          label={expanded ? t("app.showLess") : t("app.showAllNotifications")}
          onClick={() => setExpanded((v) => !v)}
        />
      )}
    </PopupShell>
  );
}
