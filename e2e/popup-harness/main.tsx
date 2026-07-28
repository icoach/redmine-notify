import { createRoot } from 'react-dom/client';
import '@/src/assets/globals.css';
import { initI18n } from '@/src/shared/i18n';
import { PopupApp } from '@/src/popup/PopupApp';

async function mount() {
  await initI18n();
  const rootEl = document.getElementById('root');
  if (!rootEl) return;

  createRoot(rootEl).render(<PopupApp />);
}

void mount();
