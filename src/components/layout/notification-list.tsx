import { useEffect, useRef, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Bug,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardCopy,
  ClipboardList,
  ExternalLink,
  FileText,
  HelpCircle,
  Info,
  Layers,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  Settings2,
} from "lucide-react";
import { cn, stripHtml } from "@/src/lib/utils";
import { resolveStatusBadgeClass } from "@/src/shared/domain/status-tones";
import type { StatusTone } from "@/src/shared/domain/types";
import { Button } from "@/src/components/ui/button";
import { Badge } from "@/src/components/ui/badge";
import type {
  ActivityEntry,
  IssueRole,
  NormalizedIssue,
  PopupTab,
} from "@/src/shared/domain/types";
import type { ActivityThread } from "@/src/shared/domain/activity-tracker";

export type IssueCopyStatus = "idle" | "loading" | "copied" | "error";

function NotificationActions({
  issueId,
  copyStatus,
  copyLabel,
  copiedLabel,
  openLabel,
  onCopy,
  onOpen,
}: {
  issueId: number;
  copyStatus: IssueCopyStatus;
  copyLabel: string;
  copiedLabel: string;
  openLabel: string;
  onCopy: () => void;
  onOpen: () => void;
}) {
  const copying = copyStatus === "loading";
  const copied = copyStatus === "copied";
  const copyTitle = copied ? copiedLabel : copyLabel;

  return (
    <div className="notif-actions">
      <button
        type="button"
        className={cn(
          "notif-action-btn",
          copied && "notif-action-btn--copied",
        )}
        onClick={(e) => {
          e.stopPropagation();
          onCopy();
        }}
        disabled={copying}
        aria-label={`${copyTitle} #${issueId}`}
      >
        <span className="notif-action-tooltip" aria-hidden>
          {copyTitle}
        </span>
        {copied ? (
          <Check className="h-4 w-4" />
        ) : copying ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ClipboardCopy className="h-4 w-4" />
        )}
      </button>
      <button
        type="button"
        className="notif-action-btn"
        onClick={(e) => {
          e.stopPropagation();
          onOpen();
        }}
        aria-label={`${openLabel} #${issueId}`}
      >
        <span className="notif-action-tooltip" aria-hidden>
          {openLabel}
        </span>
        <ExternalLink className="h-4 w-4" />
      </button>
    </div>
  );
}

function trackerIcon(trackerName: string): LucideIcon {
  const key = trackerName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (key.includes("bug") || key.includes("chyb") || key.includes("defect"))
    return Bug;
  if (
    key.includes("feature") ||
    key.includes("pozad") ||
    key.includes("vylep") ||
    key.includes("epic")
  )
    return Layers;
  if (key.includes("support") || key.includes("podpor") || key.includes("help"))
    return HelpCircle;
  if (key.includes("doc") || key.includes("wiki") || key.includes("clanek"))
    return FileText;
  return ClipboardList;
}

export function NotificationsHeader({
  workspaceName,
  workspaces,
  activeWorkspaceId,
  onWorkspaceChange,
  unreadCount,
  clearLabel,
  onClear,
  onSettings,
}: {
  workspaceName: string;
  workspaces: Array<{ id: string; name: string }>;
  activeWorkspaceId?: string;
  onWorkspaceChange: (id: string) => void;
  unreadCount: number;
  clearLabel: string;
  onClear: () => void;
  onSettings: () => void;
}) {
  const [open, setOpen] = useState(false);
  const brandRef = useRef<HTMLDivElement>(null);
  const canSwitch = workspaces.length > 1;
  const hasWorkspace = workspaces.length > 0;

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (brandRef.current && !brandRef.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  return (
    <header className="popup-header">
      <div className="popup-header-brand" ref={brandRef}>
        <span className="popup-brand">
          Redmine<span className="popup-brand-x">X</span>
        </span>
        {hasWorkspace && (
          <>
            <span className="popup-brand-sep">→</span>
            <span className="popup-workspace-switcher">
              <span className="popup-workspace-name">{workspaceName}</span>
              {canSwitch && (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="popup-workspace-toggle"
                    onClick={() => setOpen((v) => !v)}
                    aria-expanded={open}
                    aria-haspopup="listbox"
                    aria-label="Switch workspace"
                  >
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 transition-transform",
                        open && "rotate-180",
                      )}
                    />
                  </Button>
                  {open && (
                    <div className="popup-workspace-menu" role="listbox">
                      {workspaces.map((workspace) => (
                        <button
                          key={workspace.id}
                          type="button"
                          role="option"
                          aria-selected={workspace.id === activeWorkspaceId}
                          className={cn(
                            "popup-workspace-item",
                            workspace.id === activeWorkspaceId &&
                              "popup-workspace-item--active",
                          )}
                          onClick={() => {
                            onWorkspaceChange(workspace.id);
                            setOpen(false);
                          }}
                        >
                          {workspace.name}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </span>
          </>
        )}
      </div>
      <div className="popup-header-actions">
        {unreadCount > 0 && (
          <button type="button" className="popup-clear-btn" onClick={onClear}>
            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
            {clearLabel}
          </button>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="text-[#787c81] hover:text-[#333]"
          onClick={onSettings}
          aria-label="Settings"
        >
          <Settings2 className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}

export function PopupTabBar({
  activeTab,
  labels,
  onChange,
  search,
  searchPlaceholder,
  onSearchChange,
  onRefresh,
  refreshing,
  refreshTitle,
}: {
  activeTab: PopupTab;
  labels: Record<PopupTab, string>;
  onChange: (tab: PopupTab) => void;
  search?: string;
  searchPlaceholder?: string;
  onSearchChange?: (value: string) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  refreshTitle?: string;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hasSearch = search !== undefined && onSearchChange !== undefined;
  const showSearchField = hasSearch && (searchOpen || Boolean(search?.trim()));

  useEffect(() => {
    if (showSearchField) inputRef.current?.focus();
  }, [showSearchField]);

  useEffect(() => {
    if (!showSearchField) return;
    const onClick = (e: MouseEvent) => {
      if (
        searchRef.current &&
        !searchRef.current.contains(e.target as Node) &&
        !search?.trim()
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [showSearchField, search]);

  return (
    <div className="popup-tab-bar">
      <div className="popup-tab-bar-tabs">
        {(["activity", "tasks"] as PopupTab[]).map((tab) => (
          <button
            key={tab}
            type="button"
            className={cn(
              "popup-tab",
              activeTab === tab && "popup-tab--active",
            )}
            onClick={() => onChange(tab)}
          >
            {labels[tab]}
          </button>
        ))}
      </div>
      {(hasSearch || onRefresh) && (
        <div className="popup-tab-bar-actions">
          {hasSearch && (
            <div
              ref={searchRef}
              className={cn(
                "popup-tab-search",
                showSearchField && "popup-tab-search--open",
              )}
            >
              {showSearchField ? (
                <>
                  <Search className="popup-tab-search-icon" strokeWidth={2} />
                  <input
                    ref={inputRef}
                    type="search"
                    className="popup-tab-search-input"
                    placeholder={searchPlaceholder}
                    value={search}
                    onChange={(e) => onSearchChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape" && !search?.trim())
                        setSearchOpen(false);
                    }}
                  />
                </>
              ) : (
                <button
                  type="button"
                  className="popup-tab-action"
                  onClick={() => setSearchOpen(true)}
                  aria-label={searchPlaceholder}
                >
                  <Search className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              )}
            </div>
          )}
          {onRefresh && (
            <button
              type="button"
              className="popup-tab-action"
              onClick={onRefresh}
              disabled={refreshing}
              title={refreshTitle}
              aria-label={refreshTitle}
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
                strokeWidth={2}
              />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ActivityLatestRow({
  entry,
  timeLabel,
  timeTitle,
  unread,
  updateLabel,
  onOpenInRedmine,
  onCopyIssue,
  copyStatus,
  copyLabel,
  copiedLabel,
  openLabel,
  onMarkRead,
  threadCount,
  threadExpanded,
  onToggleThread,
  statusTones,
}: {
  entry: ActivityEntry;
  timeLabel: string;
  timeTitle: string;
  unread: boolean;
  updateLabel: string;
  onOpenInRedmine: () => void;
  onCopyIssue: () => void;
  copyStatus: IssueCopyStatus;
  copyLabel: string;
  copiedLabel: string;
  openLabel: string;
  onMarkRead?: () => void;
  threadCount?: number;
  threadExpanded?: boolean;
  onToggleThread?: () => void;
  statusTones: Record<number, StatusTone>;
}) {
  const Icon =
    entry.kind === "comment" ? MessageSquare : trackerIcon(entry.trackerName);

  return (
    <div className="notif-thread-latest">
      <div
        className={cn(
          "notif-row-main",
          onMarkRead && "notif-row-main--clickable",
        )}
        onClick={onMarkRead}
        onKeyDown={
          onMarkRead
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") onMarkRead();
              }
            : undefined
        }
        role={onMarkRead ? "button" : undefined}
        tabIndex={onMarkRead ? 0 : undefined}
      >
        <span className="notif-icon-wrap">
          {unread && <span className="notif-unread-dot" aria-hidden />}
          <span className="notif-icon-box">
            <Icon className="h-4 w-4 text-[#787c81]" strokeWidth={2} />
          </span>
          {threadCount != null && threadCount > 0 && onToggleThread && (
            <button
              type="button"
              className="notif-thread-count"
              onClick={(e) => {
                e.stopPropagation();
                onToggleThread();
              }}
              aria-expanded={threadExpanded}
              title="Toggle thread"
            >
              {threadCount}
              <ChevronDown strokeWidth={3} aria-hidden />
            </button>
          )}
        </span>
        <span className="notif-content">
          <span className="notif-title">
            <button
              type="button"
              className="notif-issue-id"
              onClick={(e) => {
                e.stopPropagation();
                onOpenInRedmine();
              }}
            >
              #{entry.issueId}
            </button>{" "}
            <span className="font-normal">{entry.issueSubject}</span>
          </span>
          <span className="notif-preview">
            {entry.kind === "comment" ? stripHtml(entry.message) : updateLabel}
          </span>
          <span className="notif-meta">
            <span className="notif-author">{entry.userName}</span>
            <Badge
              variant="status"
              className={cn(
                "status-badge",
                resolveStatusBadgeClass(entry.statusId, entry.statusName, statusTones),
              )}
              title={entry.statusName}
            >
              {entry.statusName}
            </Badge>
            <span className="notif-time" title={timeTitle}>
              {timeLabel}
            </span>
          </span>
        </span>
      </div>
      <NotificationActions
        issueId={entry.issueId}
        copyStatus={copyStatus}
        copyLabel={copyLabel}
        copiedLabel={copiedLabel}
        openLabel={openLabel}
        onCopy={onCopyIssue}
        onOpen={onOpenInRedmine}
      />
    </div>
  );
}

export function ActivityCompactRow({
  entry,
  timeLabel,
  timeTitle,
  unread,
  updateLabel,
  onOpenInRedmine,
  onCopyIssue,
  copyStatus,
  copyLabel,
  copiedLabel,
  openLabel,
  onMarkRead,
  statusTones,
}: {
  entry: ActivityEntry;
  timeLabel: string;
  timeTitle: string;
  unread: boolean;
  updateLabel: string;
  onOpenInRedmine: () => void;
  onCopyIssue: () => void;
  copyStatus: IssueCopyStatus;
  copyLabel: string;
  copiedLabel: string;
  openLabel: string;
  onMarkRead?: () => void;
  statusTones: Record<number, StatusTone>;
}) {
  return (
    <div
      className={cn("notif-compact", onMarkRead && "notif-compact--clickable")}
      onClick={onMarkRead}
      onKeyDown={
        onMarkRead
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") onMarkRead();
            }
          : undefined
      }
      role={onMarkRead ? "button" : undefined}
      tabIndex={onMarkRead ? 0 : undefined}
    >
      <div className="notif-compact-main">
        <div className="notif-compact-head">
          <span className="notif-compact-author">
            {unread && <span className="dot" aria-hidden />}
            <span className="name">{entry.userName}</span>
            <Badge
              variant="status"
              className={cn(
                "status-badge",
                resolveStatusBadgeClass(entry.statusId, entry.statusName, statusTones),
              )}
              title={entry.statusName}
            >
              {entry.statusName}
            </Badge>
          </span>
          <span className="notif-compact-time" title={timeTitle}>
            {timeLabel}
          </span>
        </div>
        <div className="notif-compact-preview">
          {entry.kind === "comment" ? stripHtml(entry.message) : updateLabel}
        </div>
      </div>
      <NotificationActions
        issueId={entry.issueId}
        copyStatus={copyStatus}
        copyLabel={copyLabel}
        copiedLabel={copiedLabel}
        openLabel={openLabel}
        onCopy={onCopyIssue}
        onOpen={onOpenInRedmine}
      />
    </div>
  );
}

export function ActivityThreadRow({
  thread,
  collapsed,
  onToggle,
  isUnread,
  timeLabel,
  timeTitle,
  updateLabel,
  onOpenInRedmine,
  onCopyIssue,
  copyStatusFor,
  copyLabel,
  copiedLabel,
  openLabel,
  onMarkRead,
  statusTones,
}: {
  thread: ActivityThread;
  collapsed: boolean;
  onToggle: () => void;
  isUnread: (key: string) => boolean;
  timeLabel: (entry: ActivityEntry) => string;
  timeTitle: (entry: ActivityEntry) => string;
  updateLabel: string;
  onOpenInRedmine: (entry: ActivityEntry) => void;
  onCopyIssue: (entry: ActivityEntry) => void;
  copyStatusFor: (issueId: number) => IssueCopyStatus;
  copyLabel: string;
  copiedLabel: string;
  openLabel: string;
  onMarkRead: (entry: ActivityEntry) => void;
  statusTones: Record<number, StatusTone>;
}) {
  const { latest, older } = thread;
  const hasThread = older.length > 0;

  return (
    <article
      className={cn(
        "notif-thread",
        !hasThread && "notif-thread--single",
        collapsed && "is-collapsed",
      )}
    >
      <ActivityLatestRow
        entry={latest}
        timeLabel={timeLabel(latest)}
        timeTitle={timeTitle(latest)}
        unread={isUnread(latest.key)}
        updateLabel={updateLabel}
        onOpenInRedmine={() => onOpenInRedmine(latest)}
        onCopyIssue={() => onCopyIssue(latest)}
        copyStatus={copyStatusFor(latest.issueId)}
        copyLabel={copyLabel}
        copiedLabel={copiedLabel}
        openLabel={openLabel}
        onMarkRead={
          isUnread(latest.key) ? () => onMarkRead(latest) : undefined
        }
        threadCount={hasThread ? older.length : undefined}
        threadExpanded={hasThread ? !collapsed : undefined}
        onToggleThread={hasThread ? onToggle : undefined}
        statusTones={statusTones}
      />
      {hasThread && (
        <div className="notif-thread-older">
          {older.map((entry) => (
            <ActivityCompactRow
              key={entry.key}
              entry={entry}
              timeLabel={timeLabel(entry)}
              timeTitle={timeTitle(entry)}
              unread={isUnread(entry.key)}
              updateLabel={updateLabel}
              onOpenInRedmine={() => onOpenInRedmine(entry)}
              onCopyIssue={() => onCopyIssue(entry)}
              copyStatus={copyStatusFor(entry.issueId)}
              copyLabel={copyLabel}
              copiedLabel={copiedLabel}
              openLabel={openLabel}
              onMarkRead={
                isUnread(entry.key) ? () => onMarkRead(entry) : undefined
              }
              statusTones={statusTones}
            />
          ))}
        </div>
      )}
    </article>
  );
}

export function TaskRow({
  issue,
  onOpenInRedmine,
  onCopyIssue,
  copyStatus,
  copyLabel,
  copiedLabel,
  openLabel,
  statusTones,
}: {
  issue: NormalizedIssue;
  onOpenInRedmine: () => void;
  onCopyIssue: () => void;
  copyStatus: IssueCopyStatus;
  copyLabel: string;
  copiedLabel: string;
  openLabel: string;
  statusTones: Record<number, StatusTone>;
}) {
  const Icon = trackerIcon(issue.tracker.name);

  return (
    <div className="task-row">
      <button type="button" className="task-row-id" onClick={onOpenInRedmine}>
        #{issue.id}
      </button>
      <span
        className="task-row-type"
        title={issue.tracker.name}
        aria-label={issue.tracker.name}
      >
        <Icon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
      </span>
      <span className="task-row-subject">{issue.subject}</span>
      <Badge
        variant="status"
        className={cn(
          "status-badge",
          "task-row-status",
          resolveStatusBadgeClass(issue.status.id, issue.status.name, statusTones),
        )}
        title={issue.status.name}
      >
        {issue.status.name}
      </Badge>
      <NotificationActions
        issueId={issue.id}
        copyStatus={copyStatus}
        copyLabel={copyLabel}
        copiedLabel={copiedLabel}
        openLabel={openLabel}
        onCopy={onCopyIssue}
        onOpen={onOpenInRedmine}
      />
    </div>
  );
}

export function TaskListHeader({
  labels,
}: {
  labels: { id: string; subject: string; type: string; status: string };
}) {
  return (
    <div className="task-list-header">
      <span>{labels.id}</span>
      <span className="task-list-header-type" aria-label={labels.type} />
      <span>{labels.subject}</span>
      <span>{labels.status}</span>
      <span aria-hidden />
    </div>
  );
}

export function NotificationsFooter({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <footer className="popup-footer">
      <button type="button" className="popup-footer-link" onClick={onClick}>
        {label}
        <ChevronRight className="h-3 w-3" />
      </button>
    </footer>
  );
}

const REDMINEX_URL = "https://www.redmine-x.com/";

export function PopupPromoFooter({
  tagline,
  disclosure,
  ctaLabel,
}: {
  tagline: string;
  disclosure: string;
  ctaLabel: string;
}) {
  return (
    <footer className="popup-promo-footer">
      <div className="popup-promo-copy">
        <p className="popup-promo-text">
          <strong>{tagline}</strong>
        </p>
        <p className="popup-promo-disclosure">{disclosure}</p>
      </div>
      <a
        href={REDMINEX_URL}
        target="_blank"
        rel="noopener"
        className="popup-promo-btn"
      >
        {ctaLabel}
      </a>
    </footer>
  );
}

export function PopupShell({
  children,
  promoTagline,
  promoDisclosure,
  promoCta,
  toast,
}: {
  children: ReactNode;
  promoTagline: string;
  promoDisclosure: string;
  promoCta: string;
  toast?: { message: string; error?: boolean } | null;
}) {
  return (
    <div className="popup-shell">
      <div className="popup-body">
        {children}
        {toast && (
          <div
            className={cn(
              "popup-toast",
              toast.error && "popup-toast--error",
            )}
            role="status"
            aria-live="polite"
          >
            {toast.message}
          </div>
        )}
      </div>
      <PopupPromoFooter
        tagline={promoTagline}
        disclosure={promoDisclosure}
        ctaLabel={promoCta}
      />
    </div>
  );
}

export function NotificationRow({
  issue,
  timeLabel,
  unread,
  onOpenInRedmine,
  onMarkRead,
  statusTones,
}: {
  issue: NormalizedIssue;
  timeLabel: string;
  unread: boolean;
  onOpenInRedmine: () => void;
  onMarkRead?: () => void;
  statusTones: Record<number, StatusTone>;
}) {
  const Icon = trackerIcon(issue.tracker.name);

  return (
    <div className="notif-row">
      <div
        className={cn(
          "notif-row-main",
          onMarkRead && "notif-row-main--clickable",
        )}
        onClick={onMarkRead}
        onKeyDown={
          onMarkRead
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") onMarkRead();
              }
            : undefined
        }
        role={onMarkRead ? "button" : undefined}
        tabIndex={onMarkRead ? 0 : undefined}
      >
        <span className="notif-icon-wrap">
          {unread && <span className="notif-unread-dot" aria-hidden />}
          <span className="notif-icon-box">
            <Icon className="h-4 w-4 text-[#787c81]" strokeWidth={2} />
          </span>
        </span>
        <span className="notif-content">
          <span className="notif-title">
            <button
              type="button"
              className="notif-issue-id"
              onClick={(e) => {
                e.stopPropagation();
                onOpenInRedmine();
              }}
            >
              #{issue.id}
            </button>{" "}
            <span className="font-normal">{issue.subject}</span>
          </span>
          <span className="notif-meta">
            <Badge
              variant="status"
              className={cn(
                "status-badge",
                resolveStatusBadgeClass(issue.status.id, issue.status.name, statusTones),
              )}
              title={issue.status.name}
            >
              {issue.status.name}
            </Badge>
            <span className="notif-time">{timeLabel}</span>
          </span>
        </span>
      </div>
      <button
        type="button"
        className="notif-info-btn"
        onClick={onOpenInRedmine}
        aria-label={`Open #${issue.id} in Redmine`}
      >
        <Info className="h-4 w-4" />
      </button>
    </div>
  );
}

export function RoleFilterBar({
  roles,
  activeRole,
  counts,
  onChange,
  labels,
}: {
  roles: IssueRole[];
  activeRole: IssueRole;
  counts: Record<string, number>;
  onChange: (role: IssueRole) => void;
  labels: Record<string, string>;
}) {
  return (
    <div className="popup-filter-bar">
      {roles.map((role) => {
        const active = activeRole === role;
        const count = counts[role] ?? 0;
        return (
          <button
            key={role}
            type="button"
            onClick={() => onChange(role)}
            className={cn(
              "popup-filter-pill",
              active && "popup-filter-pill--active",
            )}
          >
            {labels[role]}
            {count > 0 ? ` (${count})` : ""}
          </button>
        );
      })}
    </div>
  );
}
