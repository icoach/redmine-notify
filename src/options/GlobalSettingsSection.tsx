import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Settings2 } from 'lucide-react';
import { PanelCard } from '@/src/components/layout/brand';
import { Badge } from '@/src/components/ui/badge';
import { Button } from '@/src/components/ui/button';
import { Input, Label } from '@/src/components/ui/input';
import type { GlobalSettings } from '@/src/shared/domain/types';
import { sendMessage } from '@/src/shared/messaging/protocol';
import {
  getDesktopNotificationStatus,
  requestNotificationPermission,
  type DesktopNotificationStatus,
} from '@/src/shared/permissions/host-access';
import { getOsFamily, notificationOsHintKey } from '@/src/shared/platform/os';

export function GlobalSettingsSection({
  settings,
  onChange,
  onSave,
}: {
  settings: GlobalSettings;
  onChange: (settings: GlobalSettings) => void;
  onSave: () => void;
}) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<DesktopNotificationStatus | null>(null);
  const [osHintKey, setOsHintKey] = useState<ReturnType<typeof notificationOsHintKey>>(null);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    setStatus(await getDesktopNotificationStatus());
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    void getOsFamily().then((os) => setOsHintKey(notificationOsHintKey(os)));
  }, []);

  const handleTestNotification = async () => {
    setTesting(true);
    setFeedback(null);

    try {
      let next = await getDesktopNotificationStatus();
      if (!next.canShow) {
        const granted = await requestNotificationPermission();
        next = await getDesktopNotificationStatus();
        setStatus(next);
        if (!granted || !next.canShow) {
          setFeedback(t('options.testNotificationFailed'));
          return;
        }
      } else {
        setStatus(next);
      }

      const result = await sendMessage('TEST_DESKTOP_NOTIFICATION', {
        title: t('options.testNotificationTitle'),
        message: t('options.testNotificationMessage'),
      });

      if (!result.ok) {
        setFeedback(t('options.testNotificationFailed'));
        await refreshStatus();
        return;
      }

      setFeedback(t('options.testNotificationSent'));
    } catch {
      setFeedback(t('options.testNotificationFailed'));
      await refreshStatus();
    } finally {
      setTesting(false);
    }
  };

  const badgeLabel = !status
    ? t('options.notificationBadgeChecking')
    : status.canShow
      ? t('options.notificationBadgeAllowed')
      : t('options.notificationBadgeBlocked');

  return (
    <PanelCard title={t('options.globalSettings')} icon={<Settings2 className="h-4 w-4" />}>
      <div className="grid gap-5 p-4">
        <div className="grid gap-2">
          <Label htmlFor="maxNotifications">{t('options.maxNotifications')}</Label>
          <Input
            id="maxNotifications"
            type="number"
            min={1}
            max={10}
            value={settings.maxNotificationsPerCycle}
            onChange={(e) => onChange({ ...settings, maxNotificationsPerCycle: Number(e.target.value) })}
          />
          <p className="text-xs leading-relaxed text-[#787c81]">{t('options.maxNotificationsHint')}</p>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="activityThreadLimit">{t('options.activityThreadLimit')}</Label>
          <Input
            id="activityThreadLimit"
            type="number"
            min={10}
            max={100}
            value={settings.activityThreadLimit}
            onChange={(e) => onChange({ ...settings, activityThreadLimit: Number(e.target.value) })}
          />
          <p className="text-xs leading-relaxed text-[#787c81]">{t('options.activityThreadLimitHint')}</p>
        </div>

        <div className="grid gap-2 border-t border-[#e8ecf1] pt-4">
          <div className="flex items-center gap-2">
            <Label className="mb-0">{t('options.desktopNotifications')}</Label>
            <Badge
              variant={status?.canShow ? 'default' : 'secondary'}
              className={
                status && !status.canShow
                  ? 'bg-[#fde8e8] text-[#e20000]'
                  : undefined
              }
            >
              {badgeLabel}
            </Badge>
          </div>
          <p className="text-xs leading-relaxed text-[#787c81]">
            {t('options.notificationChromeHint')}
            {osHintKey ? ` ${t(osHintKey)}` : null}
          </p>
          <div>
            <Button
              type="button"
              variant="outline"
              disabled={testing}
              onClick={() => void handleTestNotification()}
            >
              {testing ? t('options.testNotificationTesting') : t('options.testNotification')}
            </Button>
          </div>
          {feedback ? <p className="text-xs text-[#787c81]">{feedback}</p> : null}
        </div>

        <div className="pt-1">
          <Button onClick={onSave}>{t('options.save')}</Button>
        </div>
      </div>
    </PanelCard>
  );
}
