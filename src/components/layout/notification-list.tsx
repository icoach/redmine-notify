import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Bug, Check, ChevronDown, ChevronRight, ClipboardList, ExternalLink, FileText, HelpCircle, Info, Layers, MessageSquare, Settings2 } from 'lucide-react';
import { cn, statusClass } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/button';
import { Badge } from '@/src/components/ui/badge';
import type { ActivityEntry, IssueRole, NormalizedIssue, PopupTab } from '@/src/shared/domain/types';

function trackerIcon(trackerName: string): LucideIcon {
  const key = trackerName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (key.includes('bug') || key.includes('chyb') || key.includes('defect')) return Bug;
  if (key.includes('feature') || key.includes('pozad') || key.includes('vylep') || key.includes('epic')) return Layers;
  if (key.includes('support') || key.includes('podpor') || key.includes('help')) return HelpCircle;
  if (key.includes('doc') || key.includes('wiki') || key.includes('clanek')) return FileText;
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
      if (brandRef.current && !brandRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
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
                    <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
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
                            'popup-workspace-item',
                            workspace.id === activeWorkspaceId && 'popup-workspace-item--active',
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
        <Button variant="ghost" size="icon" className="text-[#787c81] hover:text-[#333]" onClick={onSettings} aria-label="Settings">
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
}: {
  activeTab: PopupTab;
  labels: Record<PopupTab, string>;
  onChange: (tab: PopupTab) => void;
}) {
  return (
    <div className="popup-tab-bar">
      {(['activity', 'tasks'] as PopupTab[]).map((tab) => (
        <button
          key={tab}
          type="button"
          className={cn('popup-tab', activeTab === tab && 'popup-tab--active')}
          onClick={() => onChange(tab)}
        >
          {labels[tab]}
        </button>
      ))}
    </div>
  );
}

export function ActivityRow({
  entry,
  timeLabel,
  unread,
  commentLabel,
  updateLabel,
  onOpenInRedmine,
  onMarkRead,
}: {
  entry: ActivityEntry;
  timeLabel: string;
  unread: boolean;
  commentLabel: string;
  updateLabel: string;
  onOpenInRedmine: () => void;
  onMarkRead?: () => void;
}) {
  const Icon = entry.kind === 'comment' ? MessageSquare : trackerIcon(entry.trackerName);

  return (
    <div className="notif-row">
      <div
        className={cn('notif-row-main', onMarkRead && 'notif-row-main--clickable')}
        onClick={onMarkRead}
        onKeyDown={onMarkRead ? (e) => { if (e.key === 'Enter' || e.key === ' ') onMarkRead(); } : undefined}
        role={onMarkRead ? 'button' : undefined}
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
              #{entry.issueId}
            </button>{' '}
            <span className="font-normal">{entry.issueSubject}</span>
          </span>
          <span className="notif-preview">
            {entry.kind === 'comment' ? `${commentLabel}: ${entry.message}` : updateLabel}
          </span>
          <span className="notif-meta">
            <Badge variant="status" className={statusClass(entry.statusName)}>{entry.statusName}</Badge>
            <span className="notif-time">{entry.userName} · {timeLabel}</span>
          </span>
        </span>
      </div>
      <button
        type="button"
        className="notif-info-btn"
        onClick={onOpenInRedmine}
        aria-label={`Open #${entry.issueId} in Redmine`}
      >
        <Info className="h-4 w-4" />
      </button>
    </div>
  );
}

export function TaskRow({
  issue,
  onOpenInRedmine,
  typeLabel,
  unread = false,
}: {
  issue: NormalizedIssue;
  onOpenInRedmine: () => void;
  typeLabel: string;
  unread?: boolean;
}) {
  const Icon = trackerIcon(issue.tracker.name);

  return (
    <div className={cn('task-row', unread && 'task-row--unread')}>
      <span className="task-row-id">
        {unread && <span className="notif-unread-dot task-row-unread-dot" aria-hidden />}
        #{issue.id}
      </span>
      <span className="task-row-subject">{issue.subject}</span>
      <span className="task-row-type">
        <Icon className="mr-1 inline h-3.5 w-3.5 text-[#787c81]" strokeWidth={2} />
        {issue.tracker.name}
      </span>
      <Badge variant="status" className={cn('task-row-status', statusClass(issue.status.name))}>
        {issue.status.name}
      </Badge>
      <button
        type="button"
        className="task-row-link"
        onClick={onOpenInRedmine}
        aria-label={`${typeLabel} #${issue.id}`}
      >
        <ExternalLink className="h-4 w-4" />
      </button>
    </div>
  );
}

export function TaskListHeader({ labels }: { labels: { id: string; subject: string; type: string; status: string } }) {
  return (
    <div className="task-list-header">
      <span>{labels.id}</span>
      <span>{labels.subject}</span>
      <span>{labels.type}</span>
      <span>{labels.status}</span>
      <span aria-hidden />
    </div>
  );
}

export function NotificationsFooter({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <footer className="popup-footer">
      <button type="button" className="popup-footer-link" onClick={onClick}>
        {label}
        <ChevronRight className="h-4 w-4" />
      </button>
    </footer>
  );
}

const REDMINEX_URL = 'https://www.redmine-x.com/';

export function PopupPromoFooter({ tagline, ctaLabel }: { tagline: string; ctaLabel: string }) {
  return (
    <footer className="popup-promo-footer">
      <p className="popup-promo-text">
        <strong>{tagline}</strong>
      </p>
      <a
        href={REDMINEX_URL}
        target="_blank"
        rel="noopener noreferrer"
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
  promoCta,
}: {
  children: ReactNode;
  promoTagline: string;
  promoCta: string;
}) {
  return (
    <div className="popup-shell">
      <div className="popup-body">{children}</div>
      <PopupPromoFooter tagline={promoTagline} ctaLabel={promoCta} />
    </div>
  );
}

export function NotificationRow({
  issue,
  timeLabel,
  unread,
  onOpenInRedmine,
  onMarkRead,
}: {
  issue: NormalizedIssue;
  timeLabel: string;
  unread: boolean;
  onOpenInRedmine: () => void;
  onMarkRead?: () => void;
}) {
  const Icon = trackerIcon(issue.tracker.name);

  return (
    <div className="notif-row">
      <div
        className={cn('notif-row-main', onMarkRead && 'notif-row-main--clickable')}
        onClick={onMarkRead}
        onKeyDown={onMarkRead ? (e) => { if (e.key === 'Enter' || e.key === ' ') onMarkRead(); } : undefined}
        role={onMarkRead ? 'button' : undefined}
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
            </button>{' '}
            <span className="font-normal">{issue.subject}</span>
          </span>
          <span className="notif-meta">
            <Badge variant="status" className={statusClass(issue.status.name)}>{issue.status.name}</Badge>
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
            className={cn('popup-filter-pill', active && 'popup-filter-pill--active')}
          >
            {labels[role]}
            {count > 0 ? ` (${count})` : ''}
          </button>
        );
      })}
    </div>
  );
}
