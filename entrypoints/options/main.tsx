import { createRoot } from 'react-dom/client';
import '@/src/assets/globals.css';
import { initI18n } from '@/src/shared/i18n';
import { DEFAULT_GLOBAL_SETTINGS } from '@/src/shared/domain/types';
import { OptionsApp } from '@/src/options/OptionsApp';

document.body.classList.add('options-page');

async function mount() {
  const stored = await chrome.storage.local.get('globalSettings');
  const locale = (stored.globalSettings as typeof DEFAULT_GLOBAL_SETTINGS | undefined)?.locale ?? 'cs';
  await initI18n(locale);

  const rootEl = document.getElementById('root');
  if (!rootEl || rootEl.dataset.mounted === 'true') return;
  rootEl.dataset.mounted = 'true';

  createRoot(rootEl).render(<OptionsApp />);
}

void mount();
