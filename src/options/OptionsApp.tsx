import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2, Pencil, Server, Check } from 'lucide-react';
import { PanelCard } from '@/src/components/layout/brand';
import { Badge } from '@/src/components/ui/badge';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, Label, Switch } from '@/src/components/ui/input';
import { GlobalSettingsSection } from '@/src/options/GlobalSettingsSection';
import {
  createDefaultInstance,
  DEFAULT_GLOBAL_SETTINGS,
  DEFAULT_ROLE_CONFIGS,
  type GlobalSettings,
  type IssueRole,
  type RedmineInstance,
  type RedmineStatus,
  type RedmineTracker,
  type StatusTone,
} from '@/src/shared/domain/types';
import {
  autoAssignStatusTones,
  STATUS_TONES,
  statusToneClass,
} from '@/src/shared/domain/status-tones';
import { sendMessage } from '@/src/shared/messaging/protocol';
import { parseWorkspaceUrl, workspaceUrlErrorKey } from '@/src/lib/url-validation';
import {
  removeNotificationPermission,
  requestHostPermissions,
  requestNotificationPermission,
} from '@/src/shared/permissions/host-access';

type WizardStep = 'list' | 'form';

export function OptionsApp() {
  const { t } = useTranslation();
  const [step, setStep] = useState<WizardStep>('list');
  const [instances, setInstances] = useState<RedmineInstance[]>([]);
  const [globalSettings, setGlobalSettings] = useState<GlobalSettings>(DEFAULT_GLOBAL_SETTINGS);
  const [draft, setDraft] = useState<RedmineInstance>(createDefaultInstance());
  const [statuses, setStatuses] = useState<RedmineStatus[]>([]);
  const [trackers, setTrackers] = useState<RedmineTracker[]>([]);
  const [metadataLoading, setMetadataLoading] = useState(false);
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testSuccess, setTestSuccess] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const state = await sendMessage('GET_STATE');
      setInstances(state.instances);
      const gs = await chrome.storage.local.get('globalSettings');
      setGlobalSettings({ ...((gs.globalSettings as GlobalSettings | undefined) ?? DEFAULT_GLOBAL_SETTINGS), locale: 'en' });
    })();
  }, []);

  const resolveMetadataError = (error?: string): string => {
    if (error === 'PERMISSION_DENIED') return t('options.permissionDenied');
    if (error === 'INVALID_URL') return t('options.invalidUrl');
    return error ?? t('options.metadataFailed');
  };

  const loadMetadata = async (
    url: string,
    apiKey: string,
    options?: { seedEmptyStatusFilters?: boolean },
  ): Promise<boolean> => {
    setMetadataLoading(true);
    setMetadataError(null);

    try {
      const parsed = parseWorkspaceUrl(url);
      if (!parsed.ok) {
        setStatuses([]);
        setTrackers([]);
        setMetadataError(t(workspaceUrlErrorKey(parsed.reason)));
        return false;
      }

      const perm = await requestHostPermissions([parsed.url]);
      if (!perm.ok) {
        setStatuses([]);
        setTrackers([]);
        setMetadataError(t('options.permissionDenied'));
        return false;
      }

      const metadata = await sendMessage('FETCH_METADATA', { url: parsed.url, apiKey });
      if (!metadata.ok) {
        setStatuses([]);
        setTrackers([]);
        setMetadataError(resolveMetadataError(metadata.error));
        return false;
      }

      const nextStatuses = metadata.statuses ?? [];
      const nextTrackers = metadata.trackers ?? [];
      setStatuses(nextStatuses);
      setTrackers(nextTrackers);

      setDraft((prev) => ({
        ...prev,
        statusTones: autoAssignStatusTones(nextStatuses, prev.statusTones ?? {}, {
          preserveOverrides: true,
        }),
      }));

      if (options?.seedEmptyStatusFilters) {
        setDraft((prev) => {
          if (prev.filters.statusIds.length > 0) return prev;
          return {
            ...prev,
            filters: {
              ...prev.filters,
              statusIds: nextStatuses.filter((s) => !s.isClosed).map((s) => s.id),
            },
          };
        });
      }

      return true;
    } finally {
      setMetadataLoading(false);
    }
  };

  const resetFormTransientState = () => {
    setStatuses([]);
    setTrackers([]);
    setMetadataLoading(false);
    setMetadataError(null);
    setTestSuccess(false);
    setTestError(null);
  };

  const startCreate = () => {
    setDraft(createDefaultInstance());
    resetFormTransientState();
    setStep('form');
  };

  const startEdit = (instance: RedmineInstance) => {
    setDraft({
      ...instance,
      roles: instance.roles.map((r) => ({ ...r })),
      filters: { ...instance.filters },
      notifications: { ...instance.notifications },
      statusTones: { ...(instance.statusTones ?? {}) },
    });
    resetFormTransientState();
    setStep('form');
    void loadMetadata(instance.url, instance.apiKey);
  };

  const setNotificationSource = (key: 'assigned' | 'watched', enabled: boolean) => {
    setDraft((prev) => ({
      ...prev,
      notifications: { ...prev.notifications, [key]: enabled },
    }));
  };

  const resolveSaveError = (error?: string): string => {
    if (error === 'PERMISSION_DENIED') return t('options.permissionDenied');
    if (error === 'INVALID_URL') return t('options.invalidUrl');
    return t('options.saveFailed');
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestSuccess(false);
    setTestError(null);

    const parsed = parseWorkspaceUrl(draft.url);
    if (!parsed.ok) {
      setTestError(t(workspaceUrlErrorKey(parsed.reason)));
      setTesting(false);
      return;
    }

    const perm = await requestHostPermissions([parsed.url]);
    if (!perm.ok) {
      setTestError(t('options.permissionDenied'));
      setTesting(false);
      return;
    }

    const result = await sendMessage('TEST_CONNECTION', { url: parsed.url, apiKey: draft.apiKey });
    if (result.ok) {
      setTestSuccess(true);
      if (result.userId !== undefined) {
        setDraft((prev) => ({ ...prev, currentUserId: result.userId }));
      }
      await loadMetadata(parsed.url, draft.apiKey, { seedEmptyStatusFilters: true });
    } else {
      setTestError(
        result.error === 'PERMISSION_DENIED'
          ? t('options.permissionDenied')
          : result.error === 'INVALID_URL'
            ? t('options.invalidUrl')
            : (result.error ?? t('options.connectionFailed')),
      );
    }
    setTesting(false);
  };

  const toggleArrayValue = (values: number[], id: number): number[] =>
    values.includes(id) ? values.filter((v) => v !== id) : [...values, id];

  const handleResetStatusTones = () => {
    setDraft((prev) => ({
      ...prev,
      statusTones: autoAssignStatusTones(statuses, {}, { preserveOverrides: false }),
    }));
  };

  const setStatusTone = (statusId: number, tone: StatusTone) => {
    setDraft((prev) => ({
      ...prev,
      statusTones: { ...prev.statusTones, [statusId]: tone },
    }));
  };

  const handleDesktopNotificationsChange = async (enabled: boolean) => {
    if (enabled) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        setTestError(t('options.notificationPermissionDenied'));
        setDraft((prev) => ({
          ...prev,
          notifications: { ...prev.notifications, enabled: false },
        }));
        return;
      }
      setTestError(null);
    }
    setDraft((prev) => ({
      ...prev,
      notifications: { ...prev.notifications, enabled },
    }));
  };

  const handleSaveInstance = async () => {
    const parsed = parseWorkspaceUrl(draft.url);
    if (!parsed.ok) {
      setTestError(t(workspaceUrlErrorKey(parsed.reason)));
      return;
    }

    let instanceToSave = { ...draft, url: parsed.url };
    let permissionWarning: string | null = null;

    if (instanceToSave.notifications.enabled) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        instanceToSave = {
          ...instanceToSave,
          notifications: { ...instanceToSave.notifications, enabled: false },
        };
        setDraft((prev) => ({
          ...prev,
          notifications: { ...prev.notifications, enabled: false },
        }));
        permissionWarning = t('options.notificationPermissionDenied');
      }
    }

    const next = [...instances.filter((i) => i.id !== draft.id), instanceToSave].sort((a, b) =>
      a.name.localeCompare(b.name),
    );

    const perm = await requestHostPermissions(next.map((i) => i.url));
    if (!perm.ok) {
      setTestError(t('options.permissionDenied'));
      return;
    }

    setSaving(true);
    setTestError(null);
    const result = await sendMessage('SAVE_INSTANCES', { instances: next });
    if (!result.ok) {
      setTestError(resolveSaveError(result.error));
      setSaving(false);
      return;
    }

    if (!next.some((instance) => instance.notifications.enabled)) {
      await removeNotificationPermission();
    }

    await sendMessage('INSTANCES_UPDATED');
    setInstances(next);
    setMessage(permissionWarning ?? t('options.saved'));
    setSaving(false);
    setStep('list');
  };

  const handleDelete = async (id: string) => {
    const next = instances.filter((i) => i.id !== id);
    const result = await sendMessage('SAVE_INSTANCES', { instances: next });
    if (!result.ok) return;
    await sendMessage('INSTANCES_UPDATED');
    if (!next.some((instance) => instance.notifications.enabled)) {
      await removeNotificationPermission();
    }
    setInstances(next);
  };

  const handleSaveGlobal = async () => {
    await sendMessage('SAVE_GLOBAL_SETTINGS', { settings: { ...globalSettings, locale: 'en' } });
    await sendMessage('SAVE_UI', { locale: 'en' });
    setMessage(t('options.saved'));
  };

  const roleEnabled = (role: IssueRole) => draft.roles.find((r) => r.role === role)?.enabled ?? false;

  const setRoleEnabled = (role: IssueRole, enabled: boolean) => {
    setDraft((prev) => ({
      ...prev,
      roles: prev.roles.some((r) => r.role === role)
        ? prev.roles.map((r) => (r.role === role ? { ...r, enabled } : r))
        : [...prev.roles, { role, enabled }],
    }));
  };

  const roleCopy = {
    assigned: { label: 'options.assignedTab', hint: 'options.assignedTabHint' },
    reported: { label: 'options.reportedTab', hint: 'options.reportedTabHint' },
    watched: { label: 'options.watchedTab', hint: 'options.watchedTabHint' },
  } as const;

  const openStatuses = useMemo(() => statuses.filter((s) => !s.isClosed), [statuses]);
  const hasMetadata = openStatuses.length > 0 || trackers.length > 0 || statuses.length > 0;

  const renderMetadataStatus = () => {
    if (metadataLoading) {
      return <p className="text-sm text-[#787c81]">{t('options.metadataLoading')}</p>;
    }
    if (metadataError) {
      return <p className="text-sm text-[#fc5c65]">{metadataError}</p>;
    }
    if (!hasMetadata) {
      return <p className="text-sm text-[#787c81]">{t('options.metadataHint')}</p>;
    }
    return null;
  };

  if (step === 'form') {
    const isEditing = instances.some((i) => i.id === draft.id);
    const filtersMetadataStatus = renderMetadataStatus();

    return (
      <div className="options-shell options-shell--form">
        <header className="options-form-header">
          <h1 className="options-form-title">
            {isEditing ? t('options.editWorkspace') : t('options.addWorkspace')}
          </h1>
          <div className="options-form-actions">
            <Button variant="outline" size="sm" onClick={() => setStep('list')}>{t('options.cancel')}</Button>
            <Button
              size="sm"
              onClick={() => void handleSaveInstance()}
              disabled={saving || !draft.name || !draft.url || !draft.apiKey}
            >
              {t('options.save')}
            </Button>
          </div>
        </header>

        <div className="options-content">
        <Card>
          <CardHeader><CardTitle>{t('options.workspaceSettings')}</CardTitle></CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="name">{t('options.name')}</Label>
              <Input id="name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="url">{t('options.url')}</Label>
              <Input id="url" value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} placeholder="https://redmine.example.com" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="apiKey">{t('options.apiKey')}</Label>
              <Input id="apiKey" type="password" value={draft.apiKey} onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })} />
            </div>
            <div className="flex items-center gap-3">
              <Button onClick={() => void handleTestConnection()} disabled={testing || !draft.url || !draft.apiKey}>
                {testing ? '…' : t('options.testConnection')}
              </Button>
              {testSuccess && (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#00a884]">
                  <Check className="h-4 w-4" strokeWidth={2.5} />
                  {t('options.connected')}
                </span>
              )}
              {testError && <span className="text-sm text-[#fc5c65]">{testError}</span>}
            </div>
            <div className="flex items-center justify-between">
              <span>{t('options.disableWorkspace')}</span>
              <Switch
                checked={!draft.enabled}
                onCheckedChange={(v) => setDraft({ ...draft, enabled: !v })}
              />
            </div>
            <div className="grid gap-2 md:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="interval">{t('options.pollInterval')}</Label>
                <Input id="interval" type="number" min={1} max={60} value={draft.pollIntervalMin} onChange={(e) => setDraft({ ...draft, pollIntervalMin: Number(e.target.value) })} />
                <p className="text-xs leading-relaxed text-[#787c81]">{t('options.pollIntervalHint')}</p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="limit">{t('options.limit')}</Label>
                <Input id="limit" type="number" min={10} max={100} value={draft.filters.limit} onChange={(e) => setDraft({ ...draft, filters: { ...draft.filters, limit: Number(e.target.value) } })} />
                <p className="text-xs leading-relaxed text-[#787c81]">{t('options.limitHint')}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{t('options.roles')}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-[#787c81]">{t('options.rolesHint')}</p>
            {DEFAULT_ROLE_CONFIGS.map(({ role }) => (
              <div key={role} className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <span>{t(roleCopy[role].label)}</span>
                  <p className="text-xs text-[#787c81]">{t(roleCopy[role].hint)}</p>
                </div>
                <Switch checked={roleEnabled(role)} onCheckedChange={(v) => setRoleEnabled(role, v)} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{t('options.applyFilters')}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {filtersMetadataStatus ? (
              <div className="md:col-span-2">{filtersMetadataStatus}</div>
            ) : (
              <>
                <div>
                  <Label>{t('options.statuses')}</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {openStatuses.map((status) => (
                      <button
                        key={status.id}
                        type="button"
                        onClick={() => setDraft((prev) => ({
                          ...prev,
                          filters: { ...prev.filters, statusIds: toggleArrayValue(prev.filters.statusIds, status.id) },
                        }))}
                      >
                        <Badge variant={draft.filters.statusIds.includes(status.id) ? 'default' : 'outline'}>{status.name}</Badge>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <Label>{t('options.trackers')}</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {trackers.map((tracker) => (
                      <button
                        key={tracker.id}
                        type="button"
                        onClick={() => setDraft((prev) => ({
                          ...prev,
                          filters: { ...prev.filters, trackerIds: toggleArrayValue(prev.filters.trackerIds, tracker.id) },
                        }))}
                      >
                        <Badge variant={draft.filters.trackerIds.includes(tracker.id) ? 'default' : 'outline'}>{tracker.name}</Badge>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <CardTitle>{t('options.statusColors')}</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={statuses.length === 0}
              onClick={handleResetStatusTones}
            >
              {t('options.resetStatusColors')}
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {statuses.length === 0 ? (
              <p className="text-xs text-[#787c81]">{t('options.statusColorsHint')}</p>
            ) : (
              [...statuses]
                .sort((a, b) => a.id - b.id)
                .map((status) => {
                  const tone = draft.statusTones[status.id] ?? 'default';
                  return (
                    <div key={status.id} className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm">{status.name}</span>
                      {status.isClosed && (
                        <Badge variant="outline">{t('options.statusClosed')}</Badge>
                      )}
                      <Badge variant="status" className={`status-badge ml-auto ${statusToneClass(tone)}`}>
                        {t(`options.statusTone.${tone}`)}
                      </Badge>
                      <select
                        className="h-8 rounded-md border border-[#dde1e6] bg-white px-2 text-sm text-[#1d2630]"
                        value={tone}
                        onChange={(e) => setStatusTone(status.id, e.target.value as StatusTone)}
                        aria-label={`${t('options.statusColorFor')} ${status.name}`}
                      >
                        {STATUS_TONES.map((option) => (
                          <option key={option} value={option}>
                            {t(`options.statusTone.${option}`)}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{t('options.notifications')}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-[#787c81]">{t('options.notificationsHint')}</p>
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <span>{t('options.notifyAssigned')}</span>
                <p className="text-xs text-[#787c81]">{t('options.notifyAssignedHint')}</p>
              </div>
              <Switch
                checked={draft.notifications.assigned}
                onCheckedChange={(v) => setNotificationSource('assigned', v)}
              />
            </div>
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <span>{t('options.notifyWatched')}</span>
                <p className="text-xs text-[#787c81]">{t('options.notifyWatchedHint')}</p>
              </div>
              <Switch
                checked={draft.notifications.watched}
                onCheckedChange={(v) => setNotificationSource('watched', v)}
              />
            </div>
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <span>{t('options.desktopNotifications')}</span>
                <p className="text-xs text-[#787c81]">{t('options.desktopNotificationsHint')}</p>
              </div>
              <Switch
                checked={draft.notifications.enabled}
                onCheckedChange={(v) => void handleDesktopNotificationsChange(v)}
              />
            </div>
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <span>{t('options.skipOwnNotifications')}</span>
                <p className="text-xs text-[#787c81]">{t('options.skipOwnNotificationsHint')}</p>
              </div>
              <Switch
                checked={draft.notifications.skipOwn}
                onCheckedChange={(v) =>
                  setDraft((prev) => ({
                    ...prev,
                    notifications: { ...prev.notifications, skipOwn: v },
                  }))
                }
              />
            </div>
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <span>{t('options.groupByIssue')}</span>
                <p className="text-xs text-[#787c81]">{t('options.groupByIssueHint')}</p>
              </div>
              <Switch
                checked={draft.notifications.groupByIssue}
                onCheckedChange={(v) =>
                  setDraft((prev) => ({
                    ...prev,
                    notifications: { ...prev.notifications, groupByIssue: v },
                  }))
                }
              />
            </div>
            {draft.notifications.groupByIssue && (
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <span>{t('options.collapseGrouped')}</span>
                  <p className="text-xs text-[#787c81]">{t('options.collapseGroupedHint')}</p>
                </div>
                <Switch
                  checked={draft.notifications.collapseGrouped}
                  onCheckedChange={(v) =>
                    setDraft((prev) => ({
                      ...prev,
                      notifications: { ...prev.notifications, collapseGrouped: v },
                    }))
                  }
                />
              </div>
            )}
          </CardContent>
        </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="options-shell">
      <div className="options-content options-content--top">
        {message && <p className="options-flash">{message}</p>}

        <PanelCard
          title={t('options.workspace')}
          icon={<Server className="h-4 w-4" />}
          actions={
            <Button size="sm" onClick={startCreate}>
              <Plus className="h-4 w-4" /> {t('options.addWorkspace')}
            </Button>
          }
        >
          {instances.length === 0 ? (
            <div className="px-4 pb-4 pt-1 text-center text-sm text-[#787c81]">{t('app.emptyWorkspaces')}</div>
          ) : (
            <div className="divide-y divide-[#edeff0]">
              {instances.map((instance) => (
                <div key={instance.id} className="flex items-center justify-between gap-4 px-4 py-4">
                  <div>
                    <p className="font-medium">{instance.name}</p>
                    <p className="text-sm text-[#787c81]">{instance.url}</p>
                    <div className="mt-2 flex gap-2">
                      <Badge variant={instance.enabled ? 'default' : 'outline'}>{instance.enabled ? 'ON' : 'OFF'}</Badge>
                      <Badge variant="outline">{instance.pollIntervalMin} min</Badge>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="icon" onClick={() => startEdit(instance)}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="destructive" size="icon" onClick={() => void handleDelete(instance.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </PanelCard>

        <GlobalSettingsSection
          settings={globalSettings}
          onChange={setGlobalSettings}
          onSave={() => void handleSaveGlobal()}
        />
      </div>
    </div>
  );
}
