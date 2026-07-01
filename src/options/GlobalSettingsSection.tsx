import { useTranslation } from 'react-i18next';
import { Settings2 } from 'lucide-react';
import { PanelCard } from '@/src/components/layout/brand';
import { Button } from '@/src/components/ui/button';
import { Input, Label, Select } from '@/src/components/ui/input';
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
      <div className="grid gap-5 p-4 md:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="locale">{t('options.locale')}</Label>
          <Select
            id="locale"
            value={settings.locale}
            onChange={(e) => onChange({ ...settings, locale: e.target.value as GlobalSettings['locale'] })}
          >
            <option value="cs">Čeština</option>
            <option value="en">English</option>
          </Select>
        </div>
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
        </div>
        <div className="md:col-span-2 pt-1">
          <Button onClick={onSave}>{t('options.save')}</Button>
        </div>
      </div>
    </PanelCard>
  );
}
