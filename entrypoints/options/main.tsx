import { createRoot } from 'react-dom/client';
import '@/src/assets/globals.css';
import { initI18n } from '@/src/shared/i18n';
import { OptionsApp } from '@/src/options/OptionsApp';

document.body.classList.add('options-page');

async function mount() {
  await initI18n();

  const rootEl = document.getElementById('root');
  if (!rootEl || rootEl.dataset.mounted === 'true') return;
  rootEl.dataset.mounted = 'true';

  createRoot(rootEl).render(<OptionsApp />);
}

void mount();
