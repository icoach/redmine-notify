import { useTranslation } from 'react-i18next';
import { Settings2 } from 'lucide-react';
import { PanelCard } from '@/src/components/layout/brand';
import { Button } from '@/src/components/ui/button';
import { Input, Label } from '@/src/components/ui/input';
import type { GlobalSettings } from '@/src/shared/domain/types';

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
        <div className="pt-1">
          <Button onClick={onSave}>{t('options.save')}</Button>
        </div>
      </div>
    </PanelCard>
  );
}
